/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-dana.js
 * Fungsi : Menu Dana: total semua sumber dana, rincian per sumber, mata
 *          uang tiap sumber, isi saldo saat ini (ketik atau dari
 *          screenshot), pindah dana, dan
 *          tambah sumber dana. Cek saldo dan top up kartu e-money ada di
 *          kartu.js.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  A.pages = A.pages || {};

  function save(patch, message) {
    return A.ui.saveFeedback(A.store.enqueue({ type: 'settings', patch: patch }), message || A.t('set.saved'));
  }

  const month = (today) => A.insights.range('month', today);
  const isUsed = (id) => A.store.data.transactions.some((t) => A.insights.involves(t, id));
  const nameTaken = (name, exceptId) => A.accountList(A.store.data.settings)
    .some((a) => a.id !== exceptId && (a.name.toLowerCase() === name.toLowerCase() || a.short.toLowerCase() === name.toLowerCase()));

  /* ---------- Kartu kredit dan paylater ---------- */
  /* Batang limit: terpakai dibanding limit. Tanpa limit tidak ada batang. */
  A.creditMeter = function (info, code) {
    const t = A.t;
    if (info.limit === null) return null;
    const fill = el('span', { class: 'credit-fill' });
    fill.style.width = (info.used ? Math.max(3, info.ratio * 100) : 0) + '%';
    const pair = (label, value) => el('span', null, label + ' ', el('strong', null, A.money(value, code)));
    return el('div', { class: 'credit' + (info.over ? ' over' : info.ratio >= 0.8 ? ' high' : '') },
      el('div', { class: 'credit-track', 'aria-hidden': 'true' }, fill),
      el('p', { class: 'credit-legend' }, pair(t('credit.used'), info.used), pair(t('credit.limit'), info.limit)),
      info.over ? el('p', { class: 'credit-warn' }, t('credit.over', { amount: A.money(info.over, code) })) : null,
      info.temp ? el('p', { class: 'credit-note' }, t('credit.tempNote', { base: A.money(info.baseLimit || 0, code), date: A.fmtDate(info.tempTo, { day: 'numeric', month: 'short', year: 'numeric' }) })) : null,
      info.extra ? el('p', { class: 'credit-note' }, t('credit.extra', { amount: A.money(info.extra, code) })) : null);
  };

  /* Ringkasan tagihan di bawah total saldo. */
  A.creditSummary = function (data, accounts, onClick) {
    const t = A.t;
    const list = A.insights.credits(data.transactions, accounts);
    if (!list.length) return null;
    const left = list.filter((x) => x.remaining !== null);
    const body = [
      el('span', { class: 'owed-label' }, t('credit.total')),
      el('strong', null, list.map((x) => A.money(x.used, x.currency)).join(', ')),
      left.length ? el('small', null, t('credit.totalLeft', { amount: left.map((x) => A.money(x.remaining, x.currency)).join(', ') })) : null
    ];
    return onClick ? el('button', { type: 'button', class: 'hero-credit', onclick: onClick }, body) : el('div', { class: 'hero-credit' }, body);
  };

  function creditNumbers(current, today) {
    const t = A.t;
    const S = A.store;
    const code = current.currency;
    const main = A.mainCurrency();
    const info = A.insights.credit(S.data.transactions, current);
    const flow = A.insights.accountFlow(S.data.transactions, current.id, month(today));
    const value = info.limit === null ? info.used : info.remaining;
    const row = (label, amount) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, A.money(amount, code)));
    return [
      el('div', null,
        el('div', { class: 'hero-label' }, A.eyeLabel(t(info.limit === null ? 'credit.bill' : 'credit.remaining'))),
        A.bigMoney(value, code),
        A.geo.line(value, code),
        monthActivity(flow, code),
        code !== main && value ? el('p', { class: 'estimate-line' }, A.estimateLine([{ currency: code, amount: value }], main, 'cur.approx')) : null,
        info.limit === null ? el('p', { class: 'field-hint' }, t('credit.noLimit')) : A.creditMeter(info, code),
        info.limit === null && info.extra ? el('p', { class: 'field-hint' }, t('credit.extra', { amount: A.money(info.extra, code) })) : null),
      current.number ? A.ui.numberLine(current) : null,
      el('dl', { class: 'insights flat', 'aria-label': t('acc.thisMonth') },
        row(t('credit.monthSpend'), A.cents(flow.expense + flow.transferOut)),
        row(t('credit.monthPay'), A.cents(flow.income + flow.transferIn)))
    ].filter(Boolean);
  }

  /* Aplikasi bank menampilkan limit terpakai atau limit tersedia: cukup isi salah satu.
     Mengisi yang satu mengosongkan yang lain. */
  function eitherOne(used, left) {
    used.addEventListener('input', () => { if (used.value && left.value) { left.value = ''; left.dispatchEvent(new Event('input')); } });
    left.addEventListener('input', () => { if (left.value && used.value) { used.value = ''; used.dispatchEvent(new Event('input')); } });
  }
  /* Saldo kartu: minus sebesar yang terpakai. Dari limit tersedia: tersedia dikurangi limit.
     null bila keduanya kosong, NaN bila limit tersedia diisi tanpa limit. */
  A.creditOpening = function (limit, used, left) {
    if (left !== null) return limit > 0 ? A.cents(left - limit) : NaN;
    if (used !== null) return used ? -used : 0;
    return null;
  };
  const typed = (input) => (input && input.value ? input.amount() : null);

  /* Isian limit, limit terpakai, dan limit tersedia. */
  function creditEditor(account, close) {
    const t = A.t;
    const code = account.currency;
    const limit = A.ui.moneyInput(account.limit, { class: 'credit-limit-input' });
    const used = A.ui.moneyInput(null, { class: 'credit-used-input' });
    const left = A.ui.moneyInput(null, { class: 'credit-left-input' });
    const error = el('p', { class: 'form-error', role: 'alert' });
    [limit, used, left].forEach((i) => i.addEventListener('input', () => { error.textContent = ''; }));
    eitherOne(used, left);
    const fail = (key, input) => { error.textContent = t(key); A.ui.shake(input); };
    function submit() {
      const patch = { id: account.id };
      if (limit.value) {
        if (!(limit.amount() > 0)) return fail('credit.errLimit', limit);
        if (limit.amount() !== account.limit) patch.limit = limit.amount();
      } else if (account.limit !== null) patch.limit = null;
      const opening = A.creditOpening(limit.value ? limit.amount() : 0, typed(used), typed(left));
      if (Number.isNaN(opening)) return fail('credit.errAvail', limit);
      if (opening !== null) Object.assign(patch, { opening: opening, openingDate: A.today(), openingAt: new Date().toISOString() });
      if (Object.keys(patch).length === 1) return fail('credit.errNothing', limit.value ? used : limit);
      const store = (note) => {
        if (note) patch.adjustNote = note;
        close();
        save({ account: patch }, t('credit.saved', { name: account.name }));
      };
      const S = A.store;
      const current = A.accountInfo(account.id, S.data.settings);
      const tracked = (current.opening !== null || isUsed(account.id)) && !A.serverTooOld(S.data.version, A.SERVER_ADJUST);
      const before = A.insights.balanceOf(S.data.transactions, current);
      if (opening === null || !tracked || A.cents(opening - before) === 0) return store('');
      /* Angkanya berbeda dari catatan: tampilkan sebagai penyesuaian limit terpakai. */
      reviewAdjust(current, before, opening, store, close);
    }
    return el('div', { class: 'acc-opening acc-credit' },
      A.ui.field(t('credit.limitField', { code: code }), limit, t('credit.limitHint'), true),
      A.ui.field(t('credit.usedField', { code: code }), used, t('credit.usedHint'), true),
      A.ui.field(t('credit.leftField', { code: code }), left, t('credit.leftHint'), true),
      error,
      el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: submit }, t('credit.save')));
  }

  /* Kenaikan limit sementara: mulai, akhir, dan nominal limitnya selama itu. Sesudah tanggal akhir kembali ke limit biasa. */
  function tempLimitBox(account) {
    const t = A.t;
    const code = account.currency;
    const today = A.today();
    const amount = A.ui.moneyInput(typeof account.tempLimit === 'number' ? account.tempLimit : null, { class: 'temp-limit-input' });
    const from = el('input', { type: 'date', class: 'temp-from', value: account.tempFrom || today });
    const to = el('input', { type: 'date', class: 'temp-to', value: account.tempTo || A.addDays(today, 30) });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const set = typeof account.tempLimit === 'number';
    const state = A.tempLimitActive(account) ? t('credit.tempOn', { date: A.fmtDate(account.tempTo, { day: 'numeric', month: 'short', year: 'numeric' }) })
      : set && account.tempFrom > today ? t('credit.tempLater', { date: A.fmtDate(account.tempFrom, { day: 'numeric', month: 'short', year: 'numeric' }) }) : null;
    function submit() {
      if (!(amount.amount() > 0)) { error.textContent = t('credit.errLimit'); return A.ui.shake(amount); }
      if (!from.value || !to.value || from.value > to.value) { error.textContent = t('credit.tempErrDates'); return A.ui.shake(to); }
      if (to.value < today) { error.textContent = t('credit.tempErrPast'); return A.ui.shake(to); }
      save({ account: { id: account.id, tempLimit: amount.amount(), tempFrom: from.value, tempTo: to.value } }, t('credit.tempSaved', { name: account.name }));
    }
    function clear() { save({ account: { id: account.id, tempLimit: null, tempFrom: null, tempTo: null } }, t('credit.tempCleared', { name: account.name })); }
    [amount, from, to].forEach((i) => i.addEventListener('input', () => { error.textContent = ''; }));
    return el('details', { class: 'temp-limit', open: set },
      el('summary', null, t('credit.tempTitle')),
      el('p', { class: 'field-hint' }, t('credit.tempHint')),
      state ? el('p', { class: 'credit-note' }, state) : null,
      A.ui.field(t('credit.tempAmount', { code: code }), amount),
      el('div', { class: 'two-cols' }, A.ui.field(t('credit.tempFrom'), from), A.ui.field(t('credit.tempTo'), to)),
      error,
      el('div', { class: 'two-cols' },
        set ? el('button', { type: 'button', class: 'btn btn-secondary', onclick: clear }, t('credit.tempClear')) : el('span'),
        el('button', { type: 'button', class: 'btn btn-primary', onclick: submit }, t('credit.tempSave'))));
  }

  /* ---------- Panel satu sumber dana ---------- */
  /* Selisih bulan ini di bawah saldo, sama dengan ringkasan di kartu daftar. */
  function monthActivity(flow, code) {
    const t = A.t;
    const came = A.cents(flow.income + flow.transferIn);
    const went = A.cents(flow.expense + flow.transferOut);
    if (!came && !went) return el('p', { class: 'month-net' }, t('acc.quiet'));
    const net = A.cents(came - went);
    const hidden = A.privacy.hidden;
    const sign = hidden ? '' : net > 0 ? '+' : '';
    return el('div', { class: 'month-box' },
      el('p', { class: 'month-net' + (hidden || !net ? '' : net > 0 ? ' up' : ' down') }, t('acc.monthNet', { amount: sign + A.money(net, code) })),
      el('p', { class: 'field-hint month-sides' }, t('acc.monthSides', { in: A.money(came, code), out: A.money(went, code) })));
  }

  /* Pengingat kalau sumber ini lama tidak ada transaksi. */
  function quietBox(id, account) {
    const t = A.t;
    const input = el('input', { type: 'number', min: '1', max: '365', step: '1', inputmode: 'numeric', class: 'quiet-days', value: String(account.remindDays || 7) });
    const error = el('p', { class: 'form-error', role: 'alert' });
    const days = () => {
      const n = Number(input.value);
      return Number.isInteger(n) && n >= 1 && n <= 365 ? n : 0;
    };
    const row = el('div', { class: 'quiet-row', hidden: !account.remind },
      el('div', { class: 'field-with-button' }, A.ui.field(t('quiet.days'), input),
        el('button', {
          type: 'button', class: 'btn btn-secondary quiet-save', onclick: () => {
            if (!days()) { error.textContent = t('quiet.errDays'); return A.ui.shake(input); }
            input.blur();
            save({ account: { id: id, remindDays: days() } }, t('quiet.saved', { n: days() }));
          }
        }, t('common.save'))),
      error);
    input.addEventListener('input', () => { error.textContent = ''; });
    const toggle = A.ui.toggle(t('quiet.toggle'), t('quiet.hint'), !!account.remind, (v) => {
      if (A.serverTooOld(A.store.data.version, A.SERVER_QUIET)) {
        toggle.querySelector('.switch').setAttribute('aria-checked', 'false');
        return A.ui.toast(t('quiet.oldServer'), 'error', 6000);
      }
      row.hidden = !v;
      save({ account: { id: id, remind: v, remindDays: days() || 7 } });
      if (v && A.push && !A.push.isOn()) A.ui.toast(t('quiet.needPush'), 'info', 6000);
    });
    return el('div', { class: 'quiet-box' }, toggle, row);
  }

  /* Saldo asli berbeda dari catatan: simpan sebagai penyesuaian, atau catat
     penyebabnya sebagai transaksi. */
  function reviewAdjust(account, before, after, store, leave) {
    const t = A.t;
    const code = account.currency;
    const diff = A.cents(after - before);
    const note = el('input', { type: 'text', maxlength: '200', class: 'adjust-note', placeholder: t('adj.notePh') });
    const row = (label, value) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, value));
    /* Kartu kredit dan paylater dibaca sebagai limit terpakai, bukan saldo minus. */
    const credit = A.insights.isCredit(account);
    const shown = (v) => A.fmtMoney(credit ? A.cents(0 - v) : v, code);
    const change = credit ? A.cents(before - after) : diff;
    const sheet = A.ui.sheet({
      title: t('adj.title'),
      className: 'sheet-form sheet-adjust',
      body: [
        el('dl', { class: 'insights flat' },
          row(t(credit ? 'adj.usedBefore' : 'adj.before'), shown(before)), row(t(credit ? 'adj.usedAfter' : 'adj.after'), shown(after)),
          row(t('adj.diff'), (change > 0 ? '+' : '') + A.fmtMoney(change, code))),
        A.ui.field(t('adj.note'), note, null, true),
        el('p', { class: 'field-hint' }, t('adj.hint'))
      ],
      footer: [
        el('button', { type: 'button', class: 'btn btn-primary btn-block adjust-save', onclick: () => { const text = note.value.trim(); sheet.close(); store(text); } }, t('adj.save')),
        el('button', {
          type: 'button', class: 'btn btn-secondary btn-block adjust-tx', onclick: () => {
            const text = note.value.trim();
            sheet.close();
            leave();
            A.openTxForm({ preset: { type: diff < 0 ? 'pengeluaran' : 'pemasukan', account: account.id, currency: code, amount: Math.abs(diff), note: text } });
          }
        }, t('adj.asTx'))
      ]
    });
  }

  function adjustHistory(id) {
    const t = A.t;
    const list = (A.store.data.adjustments || []).filter((x) => x.account === id).slice(-6).reverse();
    if (!list.length) return null;
    return el('div', { class: 'adjust-history' }, el('h3', null, t('adj.history')),
      el('ul', { class: 'list' }, list.map((x) => {
        const diff = A.cents(x.after - x.before);
        return el('li', { class: 'adjust-row' },
          el('span', null, el('strong', null, diff ? t('adj.item') : t('adj.matched')),
            el('small', null, A.fmtDate(x.date, { day: 'numeric', month: 'short', year: 'numeric' }) + (x.note ? ', ' + x.note : ''))),
          el('span', { class: 'adjust-amount' }, (diff > 0 ? '+' : '') + A.money(diff, x.currency || 'IDR'),
            el('small', null, A.money(x.after, x.currency || 'IDR'))));
      })));
  }

  /* ---------- Pencocokan saldo awal bulan ---------- */
  A.syncPending = function () {
    const data = A.store.data;
    if (data.settings.notify.monthly === false || A.serverTooOld(data.version, A.SERVER_ADJUST)) return [];
    const month = A.today().slice(0, 7);
    return A.accountList(data.settings).filter((a) => a.active && !a.noSync && a.id !== 'talangan' &&
      String(a.openingDate || '').slice(0, 7) !== month && A.insights.balanceOf(data.transactions, a) !== 0);
  };
  A.openSyncList = function () {
    const t = A.t;
    A.inbox.readRef('sync', 'cocok');
    const body = el('div', { class: 'sync-list' });
    let sheet = null;
    const draw = () => {
      const list = A.syncPending();
      body.replaceChildren(list.length ? el('ul', { class: 'list' }, list.map((a) => {
        const balance = A.insights.balanceOf(A.store.data.transactions, a);
        return el('li', { class: 'sync-row', dataset: { id: a.id } },
          el('div', { class: 'sync-head' }, el('strong', null, a.name), el('span', null, A.money(balance, a.currency))),
          el('div', { class: 'two-cols' },
            el('button', {
              type: 'button', class: 'btn btn-small btn-primary sync-ok', onclick: () => {
                save({ account: { id: a.id, opening: balance, openingDate: A.today(), openingAt: new Date().toISOString() } }, t('adj.matchedToast', { name: a.name }));
                draw();
              }
            }, t('adj.matchBtn')),
            el('button', { type: 'button', class: 'btn btn-small btn-secondary sync-edit', onclick: () => { sheet.close(); A.openAccountSheet(a.id); } }, t('adj.update'))));
      })) : el('p', { class: 'notice info' }, t('adj.allDone')));
    };
    const onPrivacy = () => draw();
    document.addEventListener('arus-privacy', onPrivacy);
    draw();
    sheet = A.ui.sheet({
      title: t('adj.syncTitle'), className: 'sheet-form sheet-sync', headExtra: A.eyeButton(),
      body: [el('p', { class: 'field-hint' }, t('adj.syncHint')), body],
      onClose: () => document.removeEventListener('arus-privacy', onPrivacy)
    });
  };

  A.openAccountSheet = function (id) {
    const t = A.t;
    const S = A.store;
    A.inbox.readRef('acc', id);
    const account = A.accountInfo(id, S.data.settings);
    const today = A.today();
    let sheet = null;
    const numbers = el('div', { class: 'acc-summary' });

    const isCredit = A.insights.isCredit(account);

    function showNumbers() {
      const current = A.accountInfo(id, S.data.settings);
      if (isCredit) return numbers.replaceChildren(...creditNumbers(current, today));
      const code = current.currency;
      const main = A.mainCurrency();
      const flow = A.insights.accountFlow(S.data.transactions, id, month(today));
      const balance = A.insights.balanceOf(S.data.transactions, current);
      const row = (label, value) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, A.money(value, code)));
      numbers.replaceChildren(...[
        el('div', null,
          el('div', { class: 'hero-label' }, A.eyeLabel(t('acc.balance'))),
          A.bigMoney(balance, code),
          A.geo.line(balance, code),
          monthActivity(flow, code),
          code !== main && balance ? el('p', { class: 'estimate-line' }, A.estimateLine([{ currency: code, amount: balance }], main, 'cur.approx')) : null,
          A.cards.is(current)
            ? el('p', { class: 'field-hint card-when' }, A.cards.updatedText(current, S.data.transactions), el('br'), A.cards.checkedText(current, today))
            : el('p', { class: 'field-hint' }, current.opening === null ? t('acc.noOpeningLong') : t('acc.setOn', { date: A.fmtDate(current.openingDate) }))),
        current.number ? A.ui.numberLine(current) : null,
        el('dl', { class: 'insights flat', 'aria-label': t('acc.thisMonth') },
          row(t('acc.monthIn'), flow.income), row(t('acc.monthOut'), flow.expense),
          row(t('acc.transferIn'), flow.transferIn), row(t('acc.transferOut'), flow.transferOut))
      ].filter(Boolean));
    }

    /* Mengganti mata uang tidak mengonversi apa pun, jadi selalu diperingatkan. */
    async function changeCurrency(code) {
      const warning = t('cur.changeText', { before: A.fmtMoney(100000, account.currency), after: A.fmtMoney(100000, code) });
      /* Notifikasi bank dan dompet digital bawaan selalu bernominal rupiah. */
      const notif = account.builtIn && id !== 'tunai' && code !== A.BASE ? ' ' + t('cur.changeNotif', { name: account.name }) : '';
      const yes = await A.ui.confirm({
        title: t('cur.changeTitle', { name: account.name, code: code }), text: warning + notif,
        confirmLabel: t('cur.changeDo', { code: code }), danger: false
      });
      if (!yes) return currencyButton.set(account.currency);
      sheet.close();
      save({ account: { id: id, currency: code } }, t('cur.changed', { name: account.name, code: code }));
      A.openAccountSheet(id);
    }
    const currencyButton = A.currencyButton(account.currency, changeCurrency, t('acc.currency'));
    const currencyRow = el('div', { class: 'cur-field' },
      el('div', { class: 'row-text' }, el('span', { class: 'row-title' }, t('acc.currency')), el('span', { class: 'row-hint' }, A.currencyName(account.currency))),
      currencyButton);

    const amount = A.ui.moneyInput(null);
    const amountError = el('p', { class: 'form-error', role: 'alert' });
    amount.addEventListener('input', () => { amountError.textContent = ''; });
    function saveBalance() {
      if (!amount.value) { amountError.textContent = t('acc.errBalance'); return A.ui.shake(amount); }
      const value = amount.amount();
      const current = A.accountInfo(id, S.data.settings);
      const tracked = (current.opening !== null || isUsed(id)) && !A.serverTooOld(S.data.version, A.SERVER_ADJUST);
      const before = A.insights.balanceOf(S.data.transactions, current);
      const store = (note) => {
        const patch = { account: { id: id, opening: value, openingDate: A.today(), openingAt: new Date().toISOString() } };
        if (note) patch.account.adjustNote = note;
        sheet.close();
        save(patch, t('acc.balanceSaved', { name: account.name }));
      };
      if (!tracked || A.cents(value - before) === 0) return store('');
      reviewAdjust(current, before, value, store, () => sheet.close());
    }

    /* Jenis sumber bawaan sudah tetap; buatan sendiri bisa diganti. */
    const kindBox = account.builtIn ? null : el('div', { class: 'field' },
      el('span', { class: 'label' }, t('acc.kind')),
      kindPicker(account.kind, (kind) => {
        if (serverRefuses(kind)) return;
        sheet.close();
        save({ account: { id: id, kind: kind } }, t('acc.kindSaved', { name: account.name }));
        A.openAccountSheet(id);
      }));

    let numberBox = null;
    if (A.takesNumber(id)) {
      const input = el('input', {
        type: 'text', maxlength: '40', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', class: 'acct-input',
        inputmode: A.isWallet(id) ? 'tel' : account.builtIn ? 'numeric' : 'text', value: account.number || ''
      });
      const numberError = el('p', { class: 'form-error', role: 'alert' });
      input.addEventListener('input', () => { numberError.textContent = ''; });
      const saveNumber = () => {
        const value = input.value.trim();
        if (!A.validAccountNumber(value)) { numberError.textContent = A.errorText('invalid_account_number'); return A.ui.shake(input); }
        if (A.fullCardNumber(account.kind, value)) { numberError.textContent = A.errorText('invalid_card_number'); return A.ui.shake(input); }
        input.blur();
        save({ account: { id: id, number: value } }, t(value ? 'acc.numberSaved' : 'acc.numberRemoved', { name: account.name }));
        showNumbers();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveNumber(); });
      numberBox = el('div', { class: 'acc-number' },
        el('div', { class: 'field-with-button' }, A.ui.field(A.numberLabel(id), input, null, true),
          el('button', { type: 'button', class: 'btn btn-secondary', 'aria-label': t('acc.numberSave'), onclick: saveNumber }, t('common.save'))),
        numberError,
        el('p', { class: 'field-hint' }, A.numberHint(id)));
    }

    const own = [];
    if (!account.builtIn) {
      const name = el('input', { type: 'text', maxlength: '24', value: account.name });
      own.push(
        el('div', { class: 'field-with-button' }, A.ui.field(t('acc.name'), name),
          el('button', {
            type: 'button', class: 'btn btn-secondary', onclick: () => {
              const value = name.value.trim();
              if (!value) return A.ui.shake(name);
              if (nameTaken(value, id)) { A.ui.toast(t('acc.errDup'), 'error'); return A.ui.shake(name); }
              sheet.close();
              save({ account: { id: id, name: value } });
            }
          }, t('acc.rename'))),
        isUsed(id)
          ? el('p', { class: 'field-hint' }, t('acc.inUse'))
          : el('button', {
            type: 'button', class: 'btn btn-link-danger', onclick: async () => {
              const yes = await A.ui.confirm({ title: t('acc.removeTitle', { name: account.name }), text: t('acc.removeText') });
              if (!yes) return;
              sheet.close();
              save({ removeAccount: id });
            }
          }, A.icon('trash'), t('acc.remove')));
    }

    const onPrivacy = () => showNumbers();
    document.addEventListener('arus-privacy', onPrivacy);
    showNumbers();
    sheet = A.ui.sheet({
      title: account.name,
      className: 'sheet-form',
      onClose: () => document.removeEventListener('arus-privacy', onPrivacy),
      body: [
        numbers,
        /* Kartu e-money: saldonya diisi lewat "Cek saldo". */
        A.cards.is(account) ? A.cards.actions(account, () => sheet.close(), () => A.openAccountSheet(id)) : null,
        currencyRow,
        kindBox,
        isCredit ? creditEditor(account, () => sheet.close()) : null,
        isCredit && typeof account.limit === 'number' ? tempLimitBox(account) : null,
        A.cards.is(account) || isCredit ? null : el('div', { class: 'acc-opening' },
          A.ui.field(t('acc.currentBalance') + ' (' + account.currency + ')', amount, t('acc.currentHint'), true),
          amountError,
          el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: saveBalance }, t('acc.saveBalance')),
          el('button', { type: 'button', class: 'btn btn-quiet btn-block', onclick: () => { sheet.close(); A.openScan({ kind: 'balance', account: id }); } }, A.icon('camera'), t('scan.fromBalance'))),
        el('div', { class: 'two-cols' },
          el('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { sheet.close(); A.showHistory({ account: id }); } }, A.icon('navList'), t('acc.seeTx')),
          isCredit
            ? el('button', { type: 'button', class: 'btn btn-secondary pay-bill', onclick: () => { sheet.close(); A.openTxForm({ preset: { type: 'pindah', toAccount: id, currency: account.currency } }); } }, A.icon('swap'), t('credit.payBill'))
            : el('button', { type: 'button', class: 'btn btn-secondary', onclick: () => { sheet.close(); A.openTxForm({ preset: { type: 'pindah', account: id } }); } }, A.icon('swap'), t('acc.transfer'))),
        A.isMoneyAccount(id) && account.active && A.currencyOf(account) === 'IDR'
          ? el('button', { type: 'button', class: 'btn ' + (A.cards.is(account) ? 'btn-quiet' : 'btn-secondary') + ' btn-block stm-open', onclick: () => { sheet.close(); A.statement.open(id); } }, A.icon('inbox'), t('stm.title')) : null,
        numberBox,
        adjustHistory(id),
        account.active ? quietBox(id, account) : null,
        account.active ? A.ui.toggle(t('adj.join'), t('adj.joinHint'), !account.noSync, (v) => save({ account: { id: id, noSync: !v } })) : null,
        A.ui.toggle(t('acc.use'), t('acc.useHint'), account.active, (v) => save({ account: { id: id, active: v } })),
        own,
        A.icons.editor(A.icons.account(id), account.icon)
      ]
    });
  };

  /* "Rincian" dari Beranda selalu membuka tab dana uang. */
  A.showFunds = function () {
    A.prefs.fundTab = 'dana';
    A.savePrefs();
    A.go('dana');
  };

  /* ---------- Halaman ---------- */
  function totalCard(data, accounts, today) {
    const t = A.t;
    const main = A.mainCurrency();
    const all = A.insights.summarize(A.insights.inCurrency(data.transactions, main), month(today));
    return el('section', { class: 'hero' },
      el('div', { class: 'hero-balance' },
        el('div', { class: 'hero-label' }, A.eyeLabel(t('acc.total')), el('span', { class: 'hero-range' }, t('acc.count', { n: accounts.filter(A.insights.holds).length }))),
        A.bigMoney(A.insights.totalBalance(data.transactions, accounts, main), main),
        A.geo.line(A.insights.totalBalance(data.transactions, accounts, main), main),
        A.otherBalances(A.insights.balances(data.transactions, accounts), main),
        A.creditSummary(data, accounts),
        el('p', { class: 'fee-note' }, t('acc.monthFlow', { in: A.money(all.income, main), out: A.money(all.expense, main) })),
        el('div', { class: 'fund-actions' },
          el('button', { type: 'button', class: 'btn btn-small btn-secondary fund-transfer', onclick: () => A.openTxForm({ preset: { type: 'pindah' } }) }, A.icon('swap'), t('acc.transfer')),
          el('button', { type: 'button', class: 'btn btn-small btn-secondary fund-import', onclick: () => A.statement.open('') }, A.icon('inbox'), t('stm.short')))));
  }

  /* Panjang batang dibandingkan lewat kurs; tanpa kurs, per mata uang. */
  function shares(rows) {
    const main = A.mainCurrency();
    const converted = rows.map((r) => A.convert(r.balance, r.account.currency, main));
    const comparable = converted.every((v) => v !== null);
    return rows.map((r, i) => {
      const value = comparable ? converted[i] : r.balance;
      const peak = Math.max(1, ...rows.map((x, j) => (comparable ? converted[j] : x.account.currency === r.account.currency ? x.balance : 0)));
      return value > 0 ? Math.max(2, (value / peak) * 100) : 0;
    });
  }

  /* Di luar negeri: padanan dalam mata uang setempat. */
  const equalNote = (amount, code) => {
    const text = A.geo.equivalent(amount, code);
    return text ? el('span', { class: 'tx-sub geo-equal' }, el('span', null, text)) : null;
  };

  /* Mata uang selain yang utama: tulisan kecil padanannya dalam mata uang utama. */
  const mainNote = (amount, code) => {
    const text = A.mainEquivText(amount, code);
    return text ? el('small', { class: 'main-equal' }, text) : null;
  };

  A.mainNote = mainNote;

  /* Keterangan bawah saldo: selisih bulan ini. Dipakai daftar dan tampilan kartu. */
  function accountSub(account, flow) {
    const t = A.t;
    return account.opening === null
      ? el('span', { class: 'badge' }, t('acc.noOpening'))
      : el('span', null, flow.income + flow.transferIn + flow.expense + flow.transferOut
        ? t('acc.rowFlow', { in: A.moneyShort(flow.income + flow.transferIn), out: A.moneyShort(flow.expense + flow.transferOut) })
        : t('acc.quiet'));
  }
  function creditSub(info) {
    const t = A.t;
    return info.limit === null
      ? el('span', { class: 'badge' }, t('credit.noLimitShort'))
      : el('span', null, t('credit.rowUsed', { used: A.moneyShort(info.used), limit: A.moneyShort(info.limit) }));
  }

  function accountRow(data, account, balance, share, today) {
    const t = A.t;
    const flow = A.insights.accountFlow(data.transactions, account.id, month(today));
    const fill = el('span', { class: 'fund-fill' });
    fill.style.width = share + '%';
    const sub = el('span', { class: 'tx-sub' }, accountSub(account, flow));
    return el('li', null, el('button', { type: 'button', class: 'fund', dataset: { account: account.id }, onclick: () => A.openAccountSheet(account.id) },
      A.icons.node(A.icons.account(account.id), account.icon),
      el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, account.name), sub, equalNote(balance, account.currency)),
      el('span', { class: 'tx-amount' + (mainNote(balance, account.currency) ? ' stacked' : '') + (balance < 0 && !A.privacy.hidden ? ' negative' : '') }, A.money(balance, account.currency), mainNote(balance, account.currency)),
      el('span', { class: 'fund-bar', 'aria-hidden': 'true' }, fill)),
      account.number ? A.ui.numberLine(account) : null);
  }

  function creditRow(data, account) {
    const t = A.t;
    const info = A.insights.credit(data.transactions, account);
    const fill = el('span', { class: 'fund-fill' });
    fill.style.width = (info.used && info.limit !== null ? Math.max(2, info.ratio * 100) : 0) + '%';
    const sub = el('span', { class: 'tx-sub' }, creditSub(info));
    return el('li', null, el('button', {
      type: 'button', class: 'fund credit-row' + (info.over ? ' over' : info.ratio >= 0.8 ? ' high' : ''), dataset: { account: account.id }, onclick: () => A.openAccountSheet(account.id)
    },
    A.icons.node(A.icons.account(account.id), account.icon),
    el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, account.name), sub, equalNote(info.limit === null ? info.used : info.remaining, account.currency)),
    el('span', { class: 'tx-amount stacked' }, A.money(info.limit === null ? info.used : info.remaining, account.currency),
      mainNote(info.limit === null ? info.used : info.remaining, account.currency),
      el('small', null, t(info.limit === null ? 'credit.captionBill' : 'credit.captionLeft'))),
    el('span', { class: 'fund-bar', 'aria-hidden': 'true' }, fill)),
    account.number ? A.ui.numberLine(account) : null);
  }

  /* Pilihan jenis dengan ikonnya. picker.set(jenis) menandai tanpa memanggil onPick. */
  /* Jenis deposito baru dikenal server 1.8.2. */
  function serverRefuses(kind) {
    if (kind !== 'deposito' || !A.serverTooOld(A.store.data.version, A.SERVER_DEPOSIT)) return false;
    A.ui.toast(A.t('acc.depositOldServer'), 'error', 6000);
    return true;
  }

  function kindPicker(value, onPick, kinds) {
    const t = A.t;
    let current = value;
    const hint = el('p', { class: 'field-hint', 'aria-live': 'polite' });
    const shown = kinds || A.ACCOUNT_KINDS;
    const buttons = shown.map((kind) => el('button', {
      type: 'button', role: 'radio', class: 'cat', dataset: { kind: kind },
      onclick: () => { if (kind === current) return onPick(kind, true); set(kind); onPick(kind); }
    }, el('span', { class: 'cat-icon' }, A.icon(A.kindIcon(kind))), el('span', { class: 'cat-name' }, t('kind.' + kind))));
    function set(kind) {
      current = kind;
      buttons.forEach((b) => {
        const on = b.dataset.kind === kind;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      hint.textContent = !kind ? t('acc.kindHint') : shown.includes(kind) ? t('kind.' + kind + '.hint') : t('acc.guessEmoney');
    }
    const grid = el('div', { class: 'kind-grid' + (shown.length % 4 ? ' three' : ''), role: 'radiogroup', 'aria-label': t('acc.kind') }, buttons);
    const node = el('div', { class: 'kind-pick' }, grid, hint);
    node.set = set;
    node.chosen = () => current;
    set(value);
    return node;
  }

  /* ---------- Tambah sumber dana ---------- */
  /* Isian di bawah pilihan jenis mengikuti jenisnya. Semuanya boleh dikosongkan
     dan diisi belakangan dari panel sumbernya. */
  function addFields(state, currencyNode) {
    const t = A.t;
    const box = el('div', { class: 'add-fields' });
    let parts = {};
    function draw() {
      const kind = state.kind;
      const code = state.currency;
      parts = {};
      const nodes = [];
      /* Mata uang di samping kolom nominal: IDR [kolom]. */
      const withCurrency = (input) => {
        if (!currencyNode) return input;
        const row = el('div', { class: 'amount-with-cur' }, currencyNode, input);
        row.labelTarget = input;
        return row;
      };
      const keep = (key, input) => {
        input.addEventListener('input', () => { state[key] = input.value; });
        parts[key] = input;
        return input;
      };
      const money = (key, className) => {
        const input = A.ui.moneyInput(null, { class: className });
        if (state[key]) input.value = state[key];
        return keep(key, input);
      };
      if (kind === 'kartu') {
        const used = money('used', 'add-used');
        const left = money('left', 'add-left');
        eitherOne(used, left);
        nodes.push(A.ui.field(t('credit.limitField', { code: code }), withCurrency(money('limit', 'add-limit')), t('credit.limitHint'), true),
          A.ui.field(t('credit.usedField', { code: code }), used, t('credit.usedHint'), true),
          A.ui.field(t('credit.leftField', { code: code }), left, t('credit.leftHint'), true));
      } else if (kind) {
        const balance = money('balance', 'add-balance');
        nodes.push(A.ui.field(t('acc.currentBalance') + ' (' + code + ')', withCurrency(balance), t('acc.currentHint'), true),
          el('button', {
            type: 'button', class: 'btn btn-quiet btn-block add-photo', onclick: () => A.openScan({
              kind: 'balance', currency: code, pick: (value) => { balance.setAmount(value); if (!value) balance.value = '0'; state.balance = balance.value; }
            })
          }, A.icon('camera'), t('scan.fromBalance')));
      }
      if (kind && kind !== 'tunai') {
        const number = el('input', {
          type: 'text', maxlength: '40', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', class: 'acct-input add-number',
          inputmode: kind === 'ewallet' ? 'tel' : kind === 'bank' || kind === 'kartu' ? 'numeric' : 'text', value: state.number || ''
        });
        nodes.push(A.ui.field(A.numberLabelFor(kind), keep('number', number), A.numberHintFor(kind), true));
      }
      box.hidden = !nodes.length;
      box.replaceChildren(...nodes);
    }
    draw();
    return { node: box, draw: draw, parts: () => parts };
  }

  function addForm(done) {
    const t = A.t;
    const state = { kind: '', picked: false, currency: A.mainCurrency(), balance: '', limit: '', used: '', left: '', number: '', icon: '' };
    const input = el('input', { type: 'text', maxlength: '24', placeholder: t('acc.addPh'), 'aria-label': t('acc.add') });
    const chooser = A.icons.chooser(state, () => A.kindIcon(state.kind || 'lainnya'));
    let fields = null;
    const currency = A.currencyButton(state.currency, (code) => { state.currency = code; fields.draw(); }, t('acc.currency'));
    fields = addFields(state, currency);
    const choose = (kind) => { if (kind !== state.kind) { state.kind = kind; fields.draw(); chooser.redraw(); } };
    /* Kartu e-money punya tombol sendiri di atas, jadi tidak diulang di sini. */
    const shown = A.ACCOUNT_KINDS.filter((k) => k !== 'emoney');
    const kinds = kindPicker('', (kind) => { state.picked = true; choose(kind); }, shown);
    input.addEventListener('input', () => {
      /* Selama belum dipilih sendiri, jenisnya mengikuti nama. */
      if (state.picked) return;
      const guess = A.guessKind(input.value);
      kinds.set(guess);
      choose(guess);
      chooser.redraw();
    });
    const autoNote = el('div', { class: 'add-auto-note' }, el('p', { class: 'field-hint' }, t('acc.autoNote')),
      el('button', { type: 'button', class: 'text-btn add-auto-faq', onclick: () => A.openFaq('names') }, t('acc.autoFaq')));
    const form = el('form', { class: 'add-source', novalidate: true }, el('div', { class: 'add-name-row' }, chooser, input), autoNote, kinds, fields.node,
      el('div', { class: 'add-row' }, el('button', { type: 'submit', class: 'btn btn-secondary btn-block' }, t('common.add'))));
    const refuse = (message, node) => { A.ui.toast(message, 'error'); A.ui.shake(node); };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = input.value.trim();
      if (!value) return refuse(t('acc.errName'), input);
      if (nameTaken(value)) return refuse(t('acc.errDup'), input);
      const builtIn = A.hiddenBuiltIn(value, A.store.data.settings);
      const kind = builtIn ? A.kindOf(builtIn) || state.kind : kinds.chosen();
      /* Nama yang dikenali sebagai e-money tetap boleh disimpan langsung. */
      if (!kind) return refuse(t('acc.errKind'), kinds);
      if (!builtIn && serverRefuses(kind)) return A.ui.shake(kinds);
      const parts = fields.parts();
      const account = { id: 'a_' + A.uid().replace(/[^a-z0-9]/g, '').slice(0, 12), name: value, active: true, kind: kind, currency: currency.chosen() };
      const number = parts.number ? parts.number.value.trim() : '';
      if (number) {
        if (!A.validAccountNumber(number)) return refuse(A.errorText('invalid_account_number'), parts.number);
        if (A.fullCardNumber(kind, number)) return refuse(A.errorText('invalid_card_number'), parts.number);
        account.number = number;
      }
      let opening = null;
      if (parts.limit && parts.limit.value) {
        if (!(parts.limit.amount() > 0)) return refuse(t('credit.errLimit'), parts.limit);
        account.limit = parts.limit.amount();
      }
      if (parts.used) opening = A.creditOpening(account.limit || 0, typed(parts.used), typed(parts.left));
      if (Number.isNaN(opening)) return refuse(t('credit.errAvail'), parts.limit);
      if (parts.balance && parts.balance.value) opening = parts.balance.amount();
      if (opening !== null) Object.assign(account, { opening: opening, openingDate: A.today(), openingAt: new Date().toISOString() });
      /* Nama bawaan (misalnya myBCA) dinyalakan, supaya notifikasinya tetap cocok. */
      const patch = builtIn ? Object.assign({}, account, { id: builtIn }) : account;
      if (builtIn) { delete patch.name; delete patch.kind; }
      input.blur();
      done();
      save({ account: patch }, t('acc.added'));
      A.icons.attach(state, patch.id);
      A.refresh();
    });
    return form;
  }

  A.openAddSource = function () {
    const t = A.t;
    let sheet = null;
    sheet = A.ui.sheet({
      title: t('acc.add'),
      className: 'sheet-form sheet-addsource',
      body: [
        el('button', { type: 'button', class: 'btn btn-secondary btn-block add-card', onclick: () => { sheet.close(); A.cards.add(); } }, A.icon('emoney'), t('card.addLong')),
        addForm(() => sheet.close())
      ]
    });
  };

  /* Bagian di tab Dana. Urutan bagiannya disimpan sebagai penanda "sec-..." di
     depan daftar urutan sumber dana, jadi tidak perlu server baru. */
  const SECTIONS = [
    { key: 'bank', title: 'acc.secBank' },
    { key: 'ewallet', title: 'acc.secWallet' },
    { key: 'tunai', title: 'kind.tunai' },
    { key: 'tabungan', title: 'kind.tabungan' },
    { key: 'deposito', title: 'kind.deposito' },
    { key: 'investasi', title: 'kind.investasi' },
    { key: 'lainnya', title: 'kind.lainnya' },
    { key: 'emoney', title: 'card.title' },
    { key: 'credit', title: 'credit.section' }
  ];
  function sectionOf(a) {
    if (A.insights.isCredit(a)) return 'credit';
    if (A.cards.is(a)) return 'emoney';
    /* Tiap jenis sumber punya bagiannya sendiri. */
    return ['bank', 'ewallet', 'tunai', 'tabungan', 'deposito', 'investasi'].includes(a.kind) ? a.kind : 'lainnya';
  }
  const sectionOrder = () => A.order.sort(SECTIONS, A.order.get('funds'), (x) => 'sec-' + x.key);

  /* Urutan bagian, lalu isi tiap bagian. */
  function sortButton(shown) {
    const t = A.t;
    const item = (a) => ({ id: a.id, name: a.name, icon: a.icon, iconKey: A.icons.account(a.id) });
    const groups = () => {
      const used = sectionOrder().filter((x) => shown.some((a) => sectionOf(a) === x.key));
      return [{ key: 'sections', title: t('sort.sections'), items: used.map((x) => ({ id: x.key, name: t(x.title), icon: A.kindIcon(x.key === 'credit' ? 'kartu' : x.key) })) }]
        .concat(used.map((x) => ({ key: x.key, title: t(x.title), items: shown.filter((a) => sectionOf(a) === x.key).map(item) })));
    };
    if (!groups().some((g) => g.items.length > 1)) return null;
    return A.order.button(() => {
      const current = groups();
      A.order.open(current, (result) => {
        const listed = result.sections || current[0].items.map((i) => i.id);
        /* Bagian yang sedang kosong tetap pada urutan lamanya, di belakang. */
        const sections = listed.concat(sectionOrder().map((x) => x.key).filter((k) => !listed.includes(k)));
        const accounts = [].concat(...current.slice(1).map((g) => result[g.key] || g.items.map((i) => i.id)));
        A.order.save({ funds: sections.map((k) => 'sec-' + k).concat(accounts) });
      }, A.order.get('funds').length ? () => A.order.save({ funds: [] }) : null);
    });
  }

  /* Pilihan tampilan list atau kartu; hanya muncul kalau ada sumber berjenis kartu. */
  function viewToggle(list, sort) {
    const t = A.t;
    const has = list.some((a) => ['bank', 'emoney', 'credit'].includes(sectionOf(a)));
    if (!has && !sort) return null;
    const mode = A.prefs.fundView === 'card' ? 'card' : 'list';
    const pick = (value, icon, label) => el('button', {
      type: 'button', role: 'radio', class: 'view-opt' + (mode === value ? ' on' : ''), 'aria-checked': mode === value ? 'true' : 'false', 'aria-label': label, title: label, dataset: { view: value },
      onclick: () => { if (mode === value) return; A.prefs.fundView = value; A.savePrefs(); A.refresh(); }
    }, A.icon(icon));
    return el('div', { class: 'fund-tools' }, sort,
      has ? el('div', { class: 'view-switch', role: 'radiogroup', 'aria-label': t('deck.viewList') + ' / ' + t('deck.viewCard') },
        pick('list', 'viewList', t('deck.viewList')), pick('card', 'card', t('deck.viewCard'))) : null);
  }

  /* Isi kartu di tampilan kartu: angka, batang, dan keterangan sama dengan baris daftar. */
  function deckInfos(data, today) {
    const t = A.t;
    const accounts = A.accountList(data.settings).filter((a) => A.isMoneyAccount(a.id) && a.active);
    const rows = accounts.filter(A.insights.holds).map((a) => ({ account: a, balance: A.insights.balanceOf(data.transactions, a) }));
    const widths = shares(rows);
    const out = {};
    rows.forEach((r, i) => {
      const flow = A.insights.accountFlow(data.transactions, r.account.id, month(today));
      out[r.account.id] = { amount: A.money(r.balance, r.account.currency), equiv: A.mainEquivText(r.balance, r.account.currency), negative: r.balance < 0 && !A.privacy.hidden, sub: accountSub(r.account, flow), fill: widths[i] };
    });
    accounts.filter(A.insights.isCredit).forEach((a) => {
      const info = A.insights.credit(data.transactions, a);
      const value = info.limit === null ? info.used : info.remaining;
      out[a.id] = {
        amount: A.money(value, a.currency), equiv: A.mainEquivText(value, a.currency), caption: t(info.limit === null ? 'credit.captionBill' : 'credit.captionLeft'), sub: creditSub(info),
        fill: info.used && info.limit !== null ? Math.max(2, info.ratio * 100) : 0, warn: info.over ? 'over' : info.ratio >= 0.8 ? 'high' : ''
      };
    });
    return out;
  }
  (A.deck = A.deck || {}).infoFor = (account) => deckInfos(A.store.data, A.today())[account.id] || null;

  A.pages.dana = {
    render: function (root) {
      const t = A.t;
      const data = A.store.data;
      const today = A.today();
      const list = A.accountList(data.settings).filter((a) => A.isMoneyAccount(a.id));
      const accounts = list.filter((a) => a.active);
      const inactive = list.filter((a) => !a.active);
      const rows = accounts.filter(A.insights.holds).map((a) => ({ account: a, balance: A.insights.balanceOf(data.transactions, a) }));
      const credits = accounts.filter(A.insights.isCredit);
      const widths = shares(rows);
      const unassigned = data.transactions.filter(A.insights.unassigned).length;
      const missing = rows.filter((r) => r.account.opening === null).length;

      /* Aset punya tab sendiri supaya tidak tercampur dengan dana uang. */
      const tab = A.prefs.fundTab === 'aset' ? 'aset' : 'dana';
      const tabs = A.ui.segmented([{ value: 'dana', label: t('asset.tabFunds') }, { value: 'aset', label: t('asset.tabAssets') }], tab,
        (v) => { A.prefs.fundTab = v; A.savePrefs(); A.refresh(); }, t('asset.tabs'));
      tabs.classList.add('page-tabs');
      if (tab === 'aset') {
        const asset = A.assets.parts();
        return root.replaceChildren(A.assets.head(), tabs, ...A.columns(asset.main, asset.side));
      }

      const top = [
        el('div', { class: 'page-head' }, el('h1', null, t('acc.title')),
          el('button', { type: 'button', class: 'btn btn-small btn-secondary add-source-open', onclick: A.openAddSource }, A.icon('plus'), t('acc.addShort'))),
        tabs
      ];
      const cardView = A.prefs.fundView === 'card';
      const infos = cardView ? deckInfos(data, today) : {};
      const waiting = Number(today.slice(8)) <= 7 ? A.syncPending().length : 0;
      const main = [
        totalCard(data, accounts, today),
        waiting ? el('button', { type: 'button', class: 'notice warn sync-notice', onclick: A.openSyncList },
          el('span', null, t('adj.waiting', { n: waiting })), el('strong', null, t('adj.waitingDo'))) : null,
        A.cards.draftNotice(),
        unassigned ? el('button', { type: 'button', class: 'notice warn', onclick: () => A.showHistory({ account: 'none' }) },
          el('span', null, t('acc.unassigned', { n: unassigned })), el('strong', null, t('acc.unassignedAction'))) : null,
        missing ? el('p', { class: 'notice info' }, t('acc.openingAll')) : null,
        viewToggle(rows.map((r) => r.account).concat(credits), sortButton(rows.map((r) => r.account).concat(credits))),
        rows.length || credits.length ? null : A.ui.empty('wallet', t(inactive.length ? 'acc.noneTitle' : 'acc.emptyTitle'), t(inactive.length ? 'acc.noneText' : 'acc.emptyText')),
        ...sectionOrder().map((x) => {
          if (cardView && ['bank', 'emoney', 'credit'].includes(x.key)) {
            const own = accounts.filter((a) => sectionOf(a) === x.key && infos[a.id]);
            if (!own.length) return null;
            /* E-money: tiga tombol di bawah selalu untuk kartu yang sedang di depan. */
            const actions = x.key === 'emoney' ? el('div', { class: 'deck-actions' }) : null;
            const front = (i) => { if (actions) actions.replaceChildren(A.cards.actions(own[i])); };
            const stack = A.deck.stack(x.key, own.map((a) => ({ node: A.deck.card(a, infos[a.id]), make: () => A.deck.card(a, infos[a.id]) })), { onFront: front });
            return A.foldSection(x.key, t(x.title), own.length, null, stack, actions,
              x.key === 'credit' ? el('p', { class: 'field-hint deck-note' }, t('credit.excluded')) : null);
          }
          /* Kartu e-money punya bagiannya sendiri, lengkap dengan tombolnya. */
          if (x.key === 'emoney') return A.cards.fundSection();
          if (x.key === 'credit') {
            return credits.length ? A.foldSection('credit', t(x.title), credits.length, null,
              el('ul', { class: 'list' }, credits.map((a) => creditRow(data, a))),
              el('p', { class: 'field-hint' }, t('credit.excluded'))) : null;
          }
          const own = rows.map((r, i) => (sectionOf(r.account) === x.key ? accountRow(data, r.account, r.balance, widths[i], today) : null)).filter(Boolean);
          return own.length ? A.foldSection(x.key, t(x.title), own.length, null, el('ul', { class: 'list' }, own)) : null;
        })
      ];
      const side = [
        inactive.length ? el('details', { class: 'filters' },
          el('summary', null, t('acc.inactive', { n: inactive.length })),
          el('ul', { class: 'list' }, inactive.map((a) => el('li', null,
            el('button', { type: 'button', class: 'fund off', dataset: { account: a.id }, onclick: () => A.openAccountSheet(a.id) },
              A.icons.node(A.icons.account(a.id), a.icon),
              el('span', { class: 'tx-main' }, el('span', { class: 'tx-title' }, a.name))))))) : null,
        el('p', { class: 'footnote' }, t('acc.walletNote'))
      ];
      root.replaceChildren(...top.concat(A.columns(main, side)));
    }
  };
})();
