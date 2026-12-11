/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : kartu.js
 * Fungsi : Kartu e-money (Mandiri e-money, Flazz, BRIZZI, TapCash, dan
 *          lainnya): cek saldo, top up lewat Tokopedia atau Shopee, dan
 *          menjaga saldo di aplikasi tetap sama dengan saldo di kartu.
 * Batas  : aplikasi web tidak bisa membaca chip kartu, baik di iPhone maupun
 *          Android. Saldonya dilihat di aplikasi lain, lalu diketik atau
 *          diambil dari screenshot di sini. Tombol Cek saldo dan Update
 *          saldo membuka aplikasi pilihan, tempat kartu ditempelkan ke HP:
 *          di Android untuk Tokopedia dan Shopee, di iPhone hanya untuk
 *          Mandiri e-money lewat Shopee.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const C = (A.cards = {});

  /* Tautan ke dalam aplikasi, sama dengan yang dicantumkan halaman top up
     Tokopedia untuk aplikasi iOS dan Android-nya. */
  const TOKOPEDIA_PATH = 'digital/form?category_id=34';
  const TOKOPEDIA_WEB = 'https://www.tokopedia.com/top-up/';
  /* Halaman Uang Elektronik Shopee. Bila HP tidak meneruskannya ke aplikasi,
     tersedia tautan cadangan yang membuka aplikasinya saja. */
  const SHOPEE_PAGE = 'shopee.co.id/produk-digital/m/emoney';
  const SHOPEE_WEB = 'https://' + SHOPEE_PAGE;
  const SHOPEE_APP = 'shopeeid://';
  const STORES = { tokopedia: 'Tokopedia', shopee: 'Shopee' };
  const DRAFT = 'arus.topup';
  const NOMINALS = [20000, 50000, 100000, 200000, 500000];
  const FEES = [0, 1000, 1500, 2500];
  /* Pembayaran yang tampaknya memang untuk mengisi kartu. */
  const TOPUP_WORDS = /tokopedia|e-?\s?money|e-?\s?toll|flazz|brizzi|tap\s?cash|jak\s?card/i;
  /* "Shopee" hanya dianggap petunjuk bila memang lewat Shopee kamu top up. */
  const SHOPEE_WORDS = /shopee(?!\s?food)/i;

  /* [jenis, nama, halaman top up Tokopedia (kosong: tidak dilayani), aplikasi bank] */
  const TYPES = [
    ['emoney', 'Mandiri e-money', 'emoney/', "Livin' by Mandiri"],
    ['flazz', 'BCA Flazz', 'flazz/', 'myBCA'],
    ['brizzi', 'BRI BRIZZI', 'brizzi/', 'BRImo'],
    ['tapcash', 'BNI TapCash', 'bni-tap-cash/', 'BNI'],
    ['jakcard', 'JakCard', 'jakcard/', ''],
    ['kmt', 'KMT Commuter Line', '', '']
  ];
  /* Dikenali dari nama kartu. Urutannya penting. */
  const GUESSES = [
    ['flazz', /flazz/], ['brizzi', /brizzi/], ['tapcash', /tap ?cash/], ['jakcard', /jak ?card/], ['kmt', /\bkmt\b|multi ?trip|commuter|\bkrl\b/],
    ['flazz', /\bbca\b/], ['brizzi', /\bbri\b/], ['tapcash', /\bbni\b/], ['jakcard', /\bdki\b/], ['emoney', /mandiri|\be ?money\b/]
  ];

  C.typeOf = function (name) {
    const text = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
    const guess = GUESSES.find((g) => g[1].test(text));
    const found = guess && TYPES.find((t) => t[0] === guess[0]);
    return found ? { id: found[0], name: found[1], web: found[2], app: found[3] } : { id: '', name: '', web: 'emoney/', app: '' };
  };
  C.is = (account) => !!account && account.kind === 'emoney';
  C.list = (settings) => A.accountList(settings).filter((a) => a.active && C.is(a));
  /* ---------- Tokopedia atau Shopee ---------- */
  /* Pilihan disimpan di HP ini: tergantung aplikasi yang terpasang di sini. */
  C.STORES = Object.keys(STORES);
  C.store = () => (A.prefs && STORES[A.prefs.cardStore] ? A.prefs.cardStore : 'tokopedia');
  C.chosen = () => !!(A.prefs && STORES[A.prefs.cardStore]);
  C.setStore = function (store) {
    if (!STORES[store]) return;
    A.prefs.cardStore = store;
    A.savePrefs();
  };
  C.storeName = (store) => STORES[store || C.store()];
  /* Keduanya hanya melayani kartu rupiah. */
  C.usesStore = (account) => account.currency === A.BASE && !!C.typeOf(account.name).web;
  /* Cek saldo dan Update saldo (kartu ditempel ke HP). Di iPhone hanya yang
     disebut pusat bantuan Shopee: Mandiri e-money lewat Shopee. */
  C.canTap = function (account, store) {
    if (!C.usesStore(account)) return false;
    if (A.device.type === 'android') return true;
    return A.device.type === 'iphone' && (store || C.store()) === 'shopee' && C.typeOf(account.name).id === 'emoney';
  };
  C.webLink = (web, store) => ((store || C.store()) === 'shopee' ? SHOPEE_WEB : TOKOPEDIA_WEB + web);
  /* Di Android dipakai tautan intent: bila aplikasinya belum terpasang,
     Chrome membuka halaman webnya. */
  const intent = (target, fallback) => 'intent://' + target[0] + '#Intent;scheme=' + target[1] + ';package=' + target[2] +
    ';S.browser_fallback_url=' + encodeURIComponent(fallback) + ';end';
  C.appLink = function (web, store) {
    const shopee = (store || C.store()) === 'shopee';
    if (A.device.type !== 'android') return shopee ? SHOPEE_WEB : 'tokopedia://' + TOKOPEDIA_PATH;
    return intent(shopee ? [SHOPEE_PAGE, 'https', 'com.shopee.id'] : [TOKOPEDIA_PATH, 'tokopedia', 'com.tokopedia.tkpd'], C.webLink(web, store));
  };
  /* Atribut tombol utama: tautan web dibuka di luar AROES, bukan menggantikannya. */
  C.appAttrs = function (web, store) {
    const href = C.appLink(web, store);
    return href.indexOf('https:') === 0 ? A.device.outside(href) : { href: href };
  };
  /* Tautan cadangan di bawah tombol: Shopee membuka aplikasinya, Tokopedia webnya. */
  C.altLink = function (web, store) {
    if ((store || C.store()) !== 'shopee') return Object.assign({ text: 'card.openWeb' }, A.device.outside(C.webLink(web, store)));
    const home = A.device.type === 'android' ? intent(['home', 'shopeeid', 'com.shopee.id'], SHOPEE_WEB) : SHOPEE_APP;
    return { href: home, text: 'card.openHome' };
  };

  C.checkedText = function (account, today) {
    const at = account.checkedAt ? new Date(account.checkedAt) : null;
    if (!at || isNaN(at.getTime())) return A.t('card.never');
    const date = A.today(at);
    const now = today || A.today();
    const clock = () => A.fmtTime(('0' + at.getHours()).slice(-2) + ':' + ('0' + at.getMinutes()).slice(-2));
    if (date === now) return A.t('card.checkedToday', { time: clock() });
    if (date === A.addDays(now, -1)) return A.t('card.checkedYesterday', { time: clock() });
    return A.t('card.checkedOn', { date: A.fmtDate(date, { day: 'numeric', month: 'short', year: date.slice(0, 4) === now.slice(0, 4) ? undefined : 'numeric' }) });
  };

  /* Kapan saldo di aplikasi terakhir berubah: cek saldo, saldo awal, atau
     transaksi pada kartu itu. Mengembalikan Date, atau null. */
  C.updatedAt = function (account, transactions) {
    let latest = 0;
    const consider = (stamp) => {
      const time = stamp ? new Date(stamp).getTime() : NaN;
      if (time > latest) latest = time;
    };
    consider(account.checkedAt);
    consider(account.openingAt);
    (transactions || []).forEach((x) => {
      if (x.account === account.id || x.toAccount === account.id) consider(x.updatedAt || x.createdAt);
    });
    return latest ? new Date(latest) : null;
  };
  C.stampText = function (at) {
    const two = (n) => ('0' + n).slice(-2);
    return A.t('card.stamp', { date: A.fmtDate(A.today(at), { day: 'numeric', month: 'short', year: 'numeric' }), time: A.fmtTime(two(at.getHours()) + ':' + two(at.getMinutes())) });
  };
  C.updatedText = function (account, transactions) {
    const at = C.updatedAt(account, transactions);
    return at ? A.t('card.updated', { when: C.stampText(at) }) : A.t('card.updatedNever');
  };

  /* ---------- Hitungan (fungsi murni, mudah diuji) ---------- */

  const paidBy = (x) => A.cents(x.amount + (x.fee || 0));
  C.looksLikeTopUp = (x) => {
    const text = [x.merchant, x.note, x.raw].join(' ');
    return TOPUP_WORDS.test(text) || (C.store() === 'shopee' && SHOPEE_WORDS.test(text));
  };

  /* Pengeluaran yang baru tercatat (biasanya dari notifikasi) yang
     tampaknya pembayaran top up ini. */
  C.findPayment = function (transactions, card, amount, fee, today) {
    const since = A.addDays(today, -2);
    const wanted = A.cents(amount + (fee || 0));
    const found = A.insights.sortRecent(transactions).filter((x) => {
      if (x.type !== 'pengeluaran' || x.account === card.id || x.account === 'talangan' || A.currencyOf(x) !== card.currency) return false;
      if (x.date < since || x.date > today) return false;
      const paid = paidBy(x);
      return paid === wanted || paid === amount || (C.looksLikeTopUp(x) && paid > amount && paid - amount <= 5000);
    });
    return found.find(C.looksLikeTopUp) || found[0] || null;
  };

  /* Top up ke kartu ini dengan nominal sama yang sudah tercatat. */
  C.findTopUp = function (transactions, card, amount, today) {
    const since = A.addDays(today, -1);
    return A.insights.sortRecent(transactions).find((x) => x.type === 'pindah' && x.toAccount === card.id &&
      A.insights.received(x) === amount && x.date >= since && x.date <= today) || null;
  };

  /* Top up yang dicatat sesudah cek terakhir: mungkin belum di-update ke kartu. */
  C.recentTopUps = function (transactions, card, today) {
    const since = A.addDays(today, -3);
    return A.insights.sortRecent(transactions).filter((x) => x.type === 'pindah' && x.toAccount === card.id &&
      x.date >= since && (!card.checkedAt || (x.createdAt || '') > card.checkedAt) && A.insights.afterOpening(x, card));
  };

  const stamp = () => new Date().toISOString();

  C.newTopUp = function (card, from, amount, fee, now) {
    const at = now || stamp();
    return {
      id: A.uid(), date: A.today(), time: A.timeNow(), type: 'pindah', amount: amount, fee: fee || 0, category: A.transferCategory(from, card.id),
      account: from, toAccount: card.id, currency: card.currency, toAmount: 0, toCurrency: '',
      note: '', source: 'manual', merchant: '', review: false, createdAt: at, updatedAt: at, raw: ''
    };
  };

  /* Pengeluaran yang sudah ada diubah menjadi top up: uangnya tidak dipotong
     dua kali, dan selisih yang dibayar menjadi biaya admin. */
  C.asTopUp = function (x, card, amount, from) {
    const account = x.account || from;
    const tx = Object.assign({}, x, {
      type: 'pindah', category: A.transferCategory(account, card.id), account: account, toAccount: card.id,
      amount: amount, fee: A.cents(Math.max(0, paidBy(x) - amount)), currency: card.currency, toAmount: 0, toCurrency: '',
      review: !account, updatedAt: stamp()
    });
    delete tx.attachments;
    return { type: 'txUpdate', tx: tx };
  };

  /* Hasil cek saldo menjadi daftar perubahan.
     choice: match, first, spend, adjust, topup, atau convert. */
  C.checkOps = function (card, seen, balance, choice, extra) {
    const x = extra || {};
    const now = x.now || stamp();
    const account = { id: card.id, checkedAt: now };
    const ops = [];
    const gap = A.cents(Math.abs(seen - balance));
    if (choice === 'first' || choice === 'adjust') {
      Object.assign(account, { opening: seen, openingDate: A.today(), openingAt: now });
    } else if (choice === 'spend') {
      ops.push({
        type: 'txAdd',
        tx: {
          id: A.uid(), date: A.today(), time: A.timeNow(), type: 'pengeluaran', amount: gap, fee: 0, category: x.category || 'transportasi',
          account: card.id, toAccount: '', currency: card.currency, note: x.note || '', source: 'manual', merchant: '', review: false,
          createdAt: now, updatedAt: now, raw: ''
        }
      });
    } else if (choice === 'topup') {
      ops.push({ type: 'txAdd', tx: C.newTopUp(card, x.from, gap, 0, now) });
    } else if (choice === 'convert') {
      ops.push(C.asTopUp(x.payment, card, gap, x.from));
    }
    ops.push({ type: 'settings', patch: { account: account } });
    return ops;
  };

  /* ---------- Top up yang belum dicatat ---------- */
  /* Berpindah aplikasi bisa membuat iOS menutup AROES; isiannya disimpan
     di HP supaya tidak hilang. */
  C.draft = function () {
    const d = A.load(DRAFT, null);
    if (!d || !(d.amount > 0) || Date.now() - d.at > 48 * 3600000) return null;
    return C.list(A.store.data.settings).some((a) => a.id === d.card) ? d : null;
  };
  C.setDraft = (d) => A.save(DRAFT, d);
  C.forget = () => A.save(DRAFT, null);

  /* ---------- Bagian tampilan bersama ---------- */

  const describe = (x) => {
    const settings = A.store.data.settings;
    return [x.merchant || x.note || A.categoryInfo(x.category, x.type, settings).name, A.money(paidBy(x), A.currencyOf(x)),
      A.accountRoute(x, settings), A.fmtDate(x.date, { day: 'numeric', month: 'short' })].join(', ');
  };

  /* Pilihan dengan keterangan; tidak ada yang tercentang bila value kosong. */
  function choices(label, items, value, onPick) {
    const box = el('div', { class: 'choices', role: 'radiogroup', 'aria-label': label });
    let current = value;
    const render = () => box.replaceChildren(...items.map((item) => el('button', {
      type: 'button', role: 'radio', class: 'choice' + (item.value === current ? ' on' : ''), 'aria-checked': item.value === current ? 'true' : 'false',
      dataset: { value: item.value },
      onclick: () => { current = item.value; render(); onPick(current); }
    }, el('span', { class: 'choice-mark', 'aria-hidden': 'true' }),
    el('span', { class: 'choice-text' }, el('strong', null, item.label), item.hint ? el('small', null, item.hint) : null))));
    render();
    return box;
  }

  /* Sumber dana yang bisa dipakai mengisi kartu. */
  function payers(card) {
    return A.orderedAccounts(A.store.data.settings, [], false).filter((a) => a.id !== card.id && !C.is(a) && a.currency === card.currency);
  }
  function usualPayer(card) {
    const list = payers(card);
    const last = A.insights.sortRecent(A.store.data.transactions).find((x) => x.type === 'pindah' && x.toAccount === card.id && list.some((a) => a.id === x.account));
    return last ? last.account : list.length ? list[0].id : '';
  }
  function payerRow(card, selected, onPick) {
    const t = A.t;
    const chips = el('div', { class: 'acc-chips', role: 'radiogroup', 'aria-label': t('card.payFrom') });
    let current = selected;
    const render = () => chips.replaceChildren(...payers(card).map((a) => el('button', {
      type: 'button', role: 'radio', class: 'chip' + (current === a.id ? ' on' : ''), 'aria-checked': current === a.id ? 'true' : 'false',
      'aria-label': a.name, dataset: { account: a.id },
      onclick: () => { current = a.id; render(); onPick(a.id); }
    }, a.short)));
    render();
    return el('div', { class: 'field' }, el('span', { class: 'label' }, t('card.payFrom')), chips);
  }

  function amountChips(values, input, text, onPick) {
    return el('div', { class: 'chip-row quick' }, values.map((value) => el('button', {
      type: 'button', class: 'chip', dataset: { amount: String(value) }, onclick: () => { input.setAmount(value); onPick(); }
    }, text(value))));
  }

  function storeLinks(account, store, onLeave, label) {
    const t = A.t;
    const type = C.typeOf(account.name);
    const name = { store: C.storeName(store) };
    const alt = C.altLink(type.web, store);
    return [
      el('a', Object.assign({ class: 'btn btn-secondary btn-block store-app', dataset: { store: store }, onclick: () => onLeave() }, C.appAttrs(type.web, store)),
        A.icon('link'), t(label || (account.number ? 'card.openCopy' : 'card.openStore'), name)),
      store === 'shopee' ? el('p', { class: 'field-hint store-path' }, t('card.shopeePath')) : null,
      el('a', { class: 'text-btn store-web', href: alt.href, target: alt.target || null, rel: alt.rel || null, onclick: () => onLeave() }, t(alt.text, name))
    ];
  }
  /* Pindah aplikasi untuk kali ini saja; pilihan utamanya tidak berubah. */
  function storeSwitch(current, onChange) {
    return el('div', { class: 'field store-switch' }, el('span', { class: 'label' }, A.t('card.via')),
      A.ui.segmented(C.STORES.map((s) => ({ value: s, label: STORES[s] })), current, onChange, A.t('card.via')));
  }
  const copyNumber = (account) => {
    if (account.number) A.ui.copy(A.copyValue(account.number), A.t('acc.copied', { name: account.name }));
  };
  /* Ditanyakan sekali saat aplikasi pertama dipakai; bisa diganti di Pengaturan. */
  C.askStore = function () {
    const t = A.t;
    let sheet = null;
    const pick = (store) => () => {
      C.setStore(store);
      sheet.close();
      A.ui.toast(t('card.storeSaved', { store: STORES[store] }));
      A.refresh();
    };
    sheet = A.ui.sheet({
      title: t('card.storeTitle'),
      className: 'sheet-store',
      body: [
        el('p', { class: 'field-hint' }, t('card.storeText')),
        el('div', { class: 'choices' }, C.STORES.map((store) => el('button', {
          type: 'button', class: 'choice store-choice', dataset: { value: store }, onclick: pick(store)
        }, el('span', { class: 'tx-icon', 'aria-hidden': 'true' }, A.icon('emoney')),
        el('span', { class: 'choice-text' }, el('strong', null, STORES[store]), el('small', null, t('card.storeMenu.' + store)))))),
        A.device.type === 'iphone' ? el('p', { class: 'field-hint' }, t('card.storeIphone')) : null
      ]
    });
  };

  function sheetFooter(label, onSave) {
    const error = el('p', { class: 'form-error', role: 'alert' });
    const submit = el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => onSave() }, label);
    return {
      error: error, submit: submit, nodes: [error, submit],
      fail: (message, node) => { error.textContent = message; if (node) A.ui.shake(node); }
    };
  }

  /* ---------- Cek saldo ---------- */
  C.check = function (id, seenValue, back) {
    const t = A.t;
    const S = A.store;
    const card = A.accountInfo(id, S.data.settings);
    const code = card.currency;
    const money = (n) => A.money(n, code);
    const state = { choice: null, category: '', from: usualPayer(card) };
    let sheet = null;

    const seen = A.ui.moneyInput(seenValue === undefined ? null : seenValue, { 'aria-label': t('card.seen', { code: code }), class: 'card-seen' });
    if (seenValue === 0) seen.value = '0';
    const result = el('div', { class: 'card-result', 'aria-live': 'polite' });
    const foot = sheetFooter(t('card.saveCheck'), save);

    const lastCategory = () => {
      const last = A.insights.sortRecent(S.data.transactions).find((x) => x.type === 'pengeluaran' && x.account === id && x.category !== 'biaya');
      return last ? last.category : 'transportasi';
    };
    state.category = lastCategory();

    /* Keadaan saat ini: dibaca ulang karena data bisa berubah saat panel terbuka. */
    function compare() {
      const account = A.accountInfo(id, S.data.settings);
      const balance = A.insights.balanceOf(S.data.transactions, account);
      const filled = seen.value !== '';
      const value = seen.amount();
      const gap = A.cents(value - balance);
      const mode = !filled ? 'empty' : account.opening === null ? 'first' : !gap ? 'match' : gap < 0 ? 'lower' : 'higher';
      const payment = mode === 'higher' ? C.findPayment(S.data.transactions.filter((x) => A.insights.afterOpening(x, account)), account, gap, 0, A.today()) : null;
      const ups = mode === 'lower' ? C.recentTopUps(S.data.transactions, account, A.today()) : [];
      const same = ups.find((x) => A.insights.received(x) === -gap);
      const pending = same || ups.find((x) => -gap > A.insights.received(x)) || null;
      return { account: account, balance: balance, value: value, gap: gap, mode: mode, payment: payment, pending: pending, exact: !!same };
    }

    let shownMode = '';
    function draw() {
      const now = compare();
      foot.error.textContent = '';
      /* Pilihan bawaan ditentukan ulang hanya bila keadaannya berganti. */
      const key = now.mode + (now.payment ? now.payment.id : '') + (now.exact ? 'same' : '');
      if (key !== shownMode) {
        shownMode = key;
        /* Selisih persis sebesar top up baru: jangan sampai tercatat sebagai
           pemakaian tanpa kamu pilih sendiri. */
        if (now.mode === 'lower') state.choice = now.exact ? '' : 'spend';
        else if (now.mode === 'higher') state.choice = now.payment && C.looksLikeTopUp(now.payment) ? 'convert' : 'adjust';
        else state.choice = now.mode;
      }
      if (now.mode === 'empty') return result.replaceChildren();
      const row = (label, value) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, value));
      const parts = [];
      if (now.mode === 'first') parts.push(el('p', { class: 'notice info' }, t('card.first')));
      else {
        parts.push(el('dl', { class: 'insights flat' },
          row(A.eyeLabel(t('card.inApp')), money(now.balance)),
          row(t('card.diff'), (now.gap > 0 && !A.privacy.hidden ? '+' : now.gap < 0 && !A.privacy.hidden ? '−' : '') + money(Math.abs(now.gap)))));
      }
      if (now.mode === 'match') parts.push(el('p', { class: 'notice info' }, t('card.match')));
      if (now.mode === 'lower') {
        if (now.pending) parts.push(el('p', { class: 'notice warn' }, t('card.pendingWarn', { amount: money(A.insights.received(now.pending)), date: A.fmtDate(now.pending.date, { day: 'numeric', month: 'short' }) })));
        parts.push(el('p', { class: 'card-ask' }, t('card.lower', { amount: money(-now.gap) })));
        const categories = A.orderedCategories('pengeluaran', S.data.settings);
        if (!categories.some((c) => c.id === state.category)) state.category = 'lainnya';
        const select = el('select', { value: state.category }, categories.map((c) => el('option', { value: c.id }, c.name)));
        select.addEventListener('change', () => { state.category = select.value; });
        const categoryBox = el('div', { hidden: state.choice !== 'spend' }, A.ui.field(t('card.category'), select));
        parts.push(choices(t('card.how'), [
          { value: 'spend', label: t('card.choiceSpend'), hint: t('card.choiceSpendHint') },
          { value: 'adjust', label: t('card.choiceAdjust'), hint: t('card.choiceAdjustHint') }
        ], state.choice, (v) => { state.choice = v; categoryBox.hidden = v !== 'spend'; foot.error.textContent = ''; }), categoryBox);
      }
      if (now.mode === 'higher') {
        parts.push(el('p', { class: 'card-ask' }, t('card.higher', { amount: money(now.gap) })));
        const from = payerRow(card, state.from, (v) => { state.from = v; });
        from.hidden = state.choice !== 'topup';
        const items = [];
        if (now.payment) items.push({ value: 'convert', label: t('card.choiceConvert', { desc: describe(now.payment) }), hint: t('card.choiceConvertHint') });
        items.push({ value: 'topup', label: t('card.choiceTopup'), hint: t('card.choiceTopupHint') });
        items.push({ value: 'adjust', label: t('card.choiceAdjust'), hint: t('card.choiceAdjustHint') });
        parts.push(choices(t('card.how'), items, state.choice, (v) => { state.choice = v; from.hidden = v !== 'topup'; foot.error.textContent = ''; }), from);
      }
      result.replaceChildren(...parts);
    }

    function save() {
      const now = compare();
      if (now.mode === 'empty') return foot.fail(t('card.errSeen'), seen);
      if (!state.choice) return foot.fail(t('card.errChoice'), result);
      if (state.choice === 'topup' && !state.from) return foot.fail(t('acc.errFrom'), result);
      const ops = C.checkOps(now.account, now.value, now.balance, state.choice, {
        category: state.category, note: t('card.spendNote'), from: state.from, payment: now.payment
      });
      const sent = S.enqueueMany(ops);
      sheet.close();
      A.ui.saveFeedback(sent, t('card.saved', { name: card.name }));
    }

    seen.addEventListener('input', draw);
    seen.addEventListener('keydown', (e) => { if (e.key === 'Enter') seen.blur(); });

    const type = C.typeOf(card.name);
    const tap = C.canTap(card);
    let store = C.store();
    const howTo = el('p', { class: 'field-hint card-howto' });
    const links = el('div', { class: 'card-links' });
    function drawStore() {
      const apps = [type.app, C.usesStore(card) ? C.storeName(store) : ''].filter(Boolean).join(t('card.or'));
      howTo.textContent = code !== A.BASE ? t('card.howToOther')
        : tap ? t(store === 'shopee' ? 'card.howToTapShopee' : 'card.howToTap', { app: type.app || t('card.reader') })
          : t(A.device.type === 'iphone' ? 'card.howTo' : 'card.howToAny', { apps: apps || t('card.reader') });
      if (C.usesStore(card)) links.replaceChildren(...storeLinks(card, store, () => {}, tap ? 'card.openCheck' : 'card.openStore').filter(Boolean));
    }
    drawStore();
    const onPrivacy = () => draw();
    document.addEventListener('arus-privacy', onPrivacy);
    sheet = A.ui.sheet({
      title: t('card.checkTitle', { name: card.name }),
      className: 'sheet-form sheet-card',
      onClose: () => { document.removeEventListener('arus-privacy', onPrivacy); if (back && !A.ui.closingAll) back(); },
      footer: foot.nodes,
      body: [
        /* Di iPhone hanya Shopee yang bisa, jadi tidak ada yang perlu dipilih. */
        C.usesStore(card) && A.device.type === 'android' ? storeSwitch(store, (v) => { store = v; drawStore(); }) : null,
        howTo,
        C.usesStore(card) ? links : null,
        A.ui.field(t('card.seen', { code: code }), seen),
        el('button', {
          type: 'button', class: 'btn btn-quiet btn-block', onclick: () => A.openScan({
            kind: 'balance', account: id, pick: (amount) => { seen.setAmount(amount); if (!amount) seen.value = '0'; draw(); }
          })
        }, A.icon('camera'), t('card.fromShot')),
        result
      ]
    });
    draw();
  };

  /* ---------- Update saldo ---------- */
  /* Menulis saldo ke chip dilakukan oleh Tokopedia atau Shopee; AROES hanya mengantar ke
     sana, lalu mencatat hasilnya lewat panel cek saldo. */
  C.update = function (id, unused, back) {
    const t = A.t;
    const card = A.accountInfo(id, A.store.data.settings);
    const type = C.typeOf(card.name);
    const waiting = C.recentTopUps(A.store.data.transactions, card, A.today())[0];
    let sheet = null;
    let onward = false;
    let store = C.store();
    const how = el('p', { class: 'field-hint card-howto' });
    const links = el('div', { class: 'card-links' });
    function drawStore() {
      /* Bila toko pilihan tidak bisa meng-update kartu ini dari HP ini, katakan apa adanya. */
      const tap = C.canTap(card, store);
      how.textContent = t(!tap ? 'card.updateElse' : store === 'shopee' ? 'card.updateHowShopee' : 'card.updateHow', { app: type.app || t('card.reader') });
      links.replaceChildren(...(C.usesStore(card) ? storeLinks(card, store, () => {}, tap ? 'card.openUpdate' : 'card.openStore').filter(Boolean) : []));
    }
    drawStore();
    sheet = A.ui.sheet({
      title: t('card.updateTitle', { name: card.name }),
      className: 'sheet-form sheet-card sheet-update',
      onClose: () => { if (back && !onward && !A.ui.closingAll) back(); },
      footer: [el('button', { type: 'button', class: 'btn btn-primary btn-block', onclick: () => { onward = true; sheet.close(); C.check(id, undefined, back); } }, t('card.updateDone'))],
      body: [
        waiting ? el('p', { class: 'notice info' }, t('card.updateWaiting', {
          amount: A.money(A.insights.received(waiting), card.currency), date: A.fmtDate(waiting.date, { day: 'numeric', month: 'short' })
        })) : null,
        C.usesStore(card) && A.device.type === 'android' ? storeSwitch(store, (v) => { store = v; drawStore(); }) : null,
        how,
        links
      ]
    });
  };

  /* ---------- Top up ---------- */
  C.topUp = function (id, preset, back) {
    const t = A.t;
    const S = A.store;
    const card = A.accountInfo(id, S.data.settings);
    const code = card.currency;
    const given = preset || {};
    const state = { from: given.from && payers(card).some((a) => a.id === given.from) ? given.from : usualPayer(card), dup: null, dupKey: '' };
    const rupiah = code === A.BASE;
    let sheet = null;

    const amount = A.ui.moneyInput(given.amount || null, { class: 'card-amount' });
    const fee = A.ui.moneyInput(given.fee || null, { class: 'card-fee' });
    const dupBox = el('div', { class: 'dup', 'aria-live': 'polite' });
    const foot = sheetFooter(t('card.record'), save);

    function found() {
      const value = amount.amount();
      const account = A.accountInfo(id, S.data.settings);
      if (!(value > 0)) return {};
      const done = C.findTopUp(S.data.transactions, account, value, A.today());
      if (done) return { done: done };
      return { payment: C.findPayment(S.data.transactions, account, value, fee.amount(), A.today()) };
    }

    function draw() {
      foot.error.textContent = '';
      const now = found();
      const x = now.done || now.payment;
      const key = x ? (now.done ? 'done:' : 'pay:') + x.id : '';
      if (key !== state.dupKey) {
        state.dupKey = key;
        state.dup = !x ? null : now.done ? 'skip' : C.looksLikeTopUp(x) ? 'use' : '';
      }
      dupBox.hidden = !x;
      if (!x) return dupBox.replaceChildren();
      const items = now.done
        ? [{ value: 'skip', label: t('card.dupSkip') }, { value: 'new', label: t('card.dupAgain') }]
        : [{ value: 'use', label: t('card.dupUse'), hint: t('card.choiceConvertHint') }, { value: 'new', label: t('card.dupNew') }];
      dupBox.replaceChildren(
        el('p', null, now.done
          ? t('card.dupTopup', { amount: A.money(A.insights.received(x), code), name: card.name, date: A.fmtDate(x.date, { day: 'numeric', month: 'short' }) })
          : t('card.dupPay', { desc: describe(x) })),
        choices(t('card.how'), items, state.dup, (v) => { state.dup = v; foot.error.textContent = ''; }));
    }

    const numberInput = el('input', { type: 'text', inputmode: 'numeric', maxlength: '40', autocomplete: 'off', class: 'acct-input', value: '' });
    const numberError = el('p', { class: 'form-error', role: 'alert' });
    const numberBox = el('div', { class: 'acc-number' });
    function drawNumber() {
      const account = A.accountInfo(id, S.data.settings);
      if (account.number) return numberBox.replaceChildren(A.ui.numberLine(account));
      numberBox.replaceChildren(
        el('div', { class: 'field-with-button' }, A.ui.field(t('card.numberAdd'), numberInput, null, true),
          el('button', {
            type: 'button', class: 'btn btn-secondary', onclick: () => {
              const value = numberInput.value.trim();
              if (!value || !A.validAccountNumber(value)) { numberError.textContent = A.errorText('invalid_account_number'); return A.ui.shake(numberInput); }
              numberInput.blur();
              A.ui.saveFeedback(S.enqueue({ type: 'settings', patch: { account: { id: id, number: value } } }), t('acc.numberSaved', { name: card.name }));
              drawNumber();
              drawLinks();
            }
          }, t('common.save'))),
        numberError, el('p', { class: 'field-hint' }, t('acc.numberHintEmoney')));
    }

    /* Menyimpan isian sebelum berpindah aplikasi. */
    function leave() {
      copyNumber(A.accountInfo(id, S.data.settings));
      if (amount.amount() > 0) C.setDraft({ card: id, amount: amount.amount(), fee: fee.amount(), from: state.from, at: Date.now() });
    }
    const links = el('div', { class: 'card-links' });
    let store = C.store();
    const after = el('p', { class: 'field-hint card-after' });
    function drawLinks() {
      const account = A.accountInfo(id, S.data.settings);
      links.replaceChildren(...(C.usesStore(account) ? storeLinks(account, store, leave).filter(Boolean) : [el('p', { class: 'notice info' }, t('card.noStore'))]));
      after.textContent = t(store === 'shopee' ? 'card.updateHintShopee' : 'card.updateHint');
    }

    function save() {
      const value = amount.amount();
      const cost = fee.amount();
      if (!(value > 0)) return foot.fail(t('tx.errAmount'), amount);
      const now = found();
      const x = now.done || now.payment;
      if (x && !state.dup) return foot.fail(t('card.errChoice'), dupBox);
      let ops = [];
      if (now.payment && state.dup === 'use') {
        if (!now.payment.account && !state.from) return foot.fail(t('acc.errFrom'));
        ops = [C.asTopUp(now.payment, card, value, state.from)];
      } else if (!(now.done && state.dup === 'skip')) {
        if (!state.from) return foot.fail(t('acc.errFrom'));
        ops = [{ type: 'txAdd', tx: C.newTopUp(card, state.from, value, cost) }];
      }
      C.forget();
      const sent = ops.length ? S.enqueueMany(ops) : null;
      sheet.close();
      if (!sent) return A.refresh();
      A.ui.saveFeedback(sent, t(C.usesStore(card) ? 'card.recorded' : 'card.recordedPlain'));
    }

    amount.addEventListener('input', draw);
    fee.addEventListener('input', draw);
    const onPrivacy = () => { state.dupKey = ''; draw(); };
    document.addEventListener('arus-privacy', onPrivacy);
    drawNumber();
    drawLinks();
    const number = (n) => A.groupDigits(n);
    sheet = A.ui.sheet({
      title: t('card.topupTitle', { name: card.name }),
      className: 'sheet-form sheet-card',
      onClose: () => { document.removeEventListener('arus-privacy', onPrivacy); A.refresh(); if (back && !A.ui.closingAll) back(); },
      footer: foot.nodes,
      body: [
        el('div', { class: 'field-group' }, A.ui.field(t('card.nominal', { code: code }), amount), rupiah ? amountChips(NOMINALS, amount, number, draw) : null),
        payerRow(card, state.from, (v) => { state.from = v; draw(); }),
        el('div', { class: 'field-group' }, A.ui.field(t('tx.fee') + ' (' + code + ')', fee, null, true), rupiah ? amountChips(FEES, fee, number, draw) : null),
        numberBox,
        C.usesStore(card) ? storeSwitch(store, (v) => { store = v; drawLinks(); }) : null,
        links,
        C.usesStore(card) ? after : null,
        dupBox
      ]
    });
    draw();
  };

  /* ---------- Tambah kartu ---------- */
  C.add = function () {
    const t = A.t;
    const S = A.store;
    const state = { type: null, typed: false, icon: '' };
    let sheet = null;
    const taken = (name) => A.accountList(S.data.settings).some((a) => a.name.toLowerCase() === name.toLowerCase() || a.short.toLowerCase() === name.toLowerCase());
    const free = (name) => {
      let next = name;
      for (let i = 2; taken(next); i++) next = name + ' ' + i;
      return next;
    };
    const name = el('input', { type: 'text', maxlength: '24' });
    name.addEventListener('input', () => { state.typed = name.value.trim() !== ''; foot.error.textContent = ''; });
    const number = el('input', { type: 'text', inputmode: 'numeric', maxlength: '40', autocomplete: 'off', class: 'acct-input' });
    const balance = A.ui.moneyInput(null);
    const chips = el('div', { class: 'chip-row chip-grid', role: 'radiogroup', 'aria-label': t('card.type') });
    const options = TYPES.map((x) => [x[0], x[1]]).concat([['', t('card.other')]]);
    const drawChips = () => chips.replaceChildren(...options.map(([value, label]) => el('button', {
      type: 'button', role: 'radio', class: 'chip' + (state.type === value ? ' on' : ''), 'aria-checked': state.type === value ? 'true' : 'false',
      dataset: { type: value || 'other' },
      onclick: () => {
        state.type = value;
        foot.error.textContent = '';
        if (value && !state.typed) name.value = free(label);
        if (!value && !state.typed) name.value = '';
        drawChips();
      }
    }, label)));
    const chooser = A.icons.chooser(state, () => 'emoney');
    const foot = sheetFooter(t('card.add'), save);

    function save() {
      const value = name.value.trim();
      if (!value) return foot.fail(t(state.type === null ? 'card.errType' : 'acc.errName'), state.type === null ? chips : name);
      if (taken(value)) return foot.fail(t('acc.errDup'), name);
      const digits = number.value.trim();
      if (digits && !A.validAccountNumber(digits)) return foot.fail(A.errorText('invalid_account_number'), number);
      const account = { id: 'a_' + A.uid().replace(/[^a-z0-9]/g, '').slice(0, 12), name: value, kind: 'emoney', active: true, currency: A.BASE };
      if (digits) account.number = digits;
      if (balance.value !== '') {
        const now = stamp();
        Object.assign(account, { opening: balance.amount(), openingDate: A.today(), openingAt: now, checkedAt: now });
      }
      sheet.close();
      A.ui.saveFeedback(S.enqueue({ type: 'settings', patch: { account: account } }), t('card.added', { name: value }));
      A.icons.attach(state, account.id);
      A.refresh();
    }

    /* Cek saldo sebelum menambah: sama seperti di Dana, membuka Tokopedia atau Shopee. */
    let store = C.store();
    const howTo = el('p', { class: 'field-hint card-howto' });
    const links = el('div', { class: 'card-links' });
    const switchHost = el('div');
    const fold = el('div', { class: 'insight-fold card-check-fold' }, el('div', { class: 'insight-fold-in' }, switchHost, howTo, links));
    const drawCheck = () => {
      const label = state.type ? (options.find((o) => o[0] === state.type) || [])[1] : name.value.trim();
      const temp = { name: label || '', currency: A.BASE, number: number.value.trim() };
      const type = C.typeOf(temp.name);
      const tap = C.canTap(temp, store);
      const apps = [type.app, C.usesStore(temp) ? C.storeName(store) : ''].filter(Boolean).join(t('card.or'));
      howTo.textContent = tap ? t(store === 'shopee' ? 'card.howToTapShopee' : 'card.howToTap', { app: type.app || t('card.reader') })
        : t(!C.usesStore(temp) ? 'card.howToOther' : A.device.type === 'iphone' ? 'card.howTo' : 'card.howToAny', { apps: apps || t('card.reader') });
      switchHost.replaceChildren(...(C.usesStore(temp) && A.device.type === 'android' ? [storeSwitch(store, (v) => { store = v; drawCheck(); })] : []));
      links.replaceChildren(...(C.usesStore(temp) ? storeLinks(temp, store, () => {}, tap ? 'card.openCheck' : 'card.openStore').filter(Boolean) : []));
    };
    const checkBtn = el('button', {
      type: 'button', class: 'btn btn-primary btn-block', dataset: { card: 'check' }, onclick: () => {
        if (state.type === null) return foot.fail(t('card.errType'), chips);
        const open = !fold.classList.contains('open');
        if (open) drawCheck();
        fold.classList.toggle('open', open);
      }
    }, A.icon('sync'), t('card.check'));

    drawChips();
    sheet = A.ui.sheet({
      title: t('card.addLong'),
      className: 'sheet-form sheet-card',
      footer: foot.nodes,
      body: [
        el('div', { class: 'field' }, el('span', { class: 'label' }, t('card.type')), chips),
        A.ui.field(t('card.name'), el('div', { class: 'add-name-row' }, chooser, name)),
        A.ui.field(t('card.numberAdd'), number, t('acc.numberHintEmoney'), true),
        checkBtn, fold,
        A.ui.field(t('card.balanceNow') + ' (' + A.BASE + ')', balance, null, true)
      ]
    });
  };

  /* ---------- Potongan untuk halaman lain ---------- */

  /* Tombol di menu Dana dan panel kartu, sama untuk semua kartu: Cek saldo,
     Update saldo, dan Top up. before dipanggil untuk menutup panel yang sedang terbuka. */
  C.actions = function (account, before, back) {
    const t = A.t;
    /* back: ke mana kembali sesudah panelnya ditutup (detail kartu). */
    const go = (open) => () => { if (before) before(); open(account.id, undefined, back); };
    return el('div', { class: 'three-cols card-actions' },
      el('button', { type: 'button', class: 'btn btn-primary', dataset: { card: 'check' }, onclick: go(C.check) }, A.icon('sync'), t('card.check')),
      el('button', { type: 'button', class: 'btn btn-quiet', dataset: { card: 'update' }, onclick: go(C.update) }, A.icon('emoney'), t('card.update')),
      el('button', { type: 'button', class: 'btn btn-secondary', dataset: { card: 'topup' }, onclick: go(C.topUp) }, A.icon('plus'), t('card.topup')));
  };

  C.draftNotice = function () {
    const t = A.t;
    const d = C.draft();
    if (!d) return null;
    const card = A.accountInfo(d.card, A.store.data.settings);
    return el('div', { class: 'notice warn card-draft' },
      el('span', null, t('card.draft', { amount: A.money(d.amount, card.currency), name: card.name })),
      el('span', { class: 'card-draft-actions' },
        el('button', { type: 'button', class: 'btn btn-small btn-secondary', onclick: () => { C.forget(); A.refresh(); } }, t('card.draftDrop')),
        el('button', { type: 'button', class: 'btn btn-small btn-primary', onclick: () => C.topUp(d.card, d) }, t('card.draftDo'))));
  };

  /* Satu baris kartu: nama, saldo, dan kapan terakhir diperbarui. */
  function cardRow(card, data) {
    const balance = A.insights.balanceOf(data.transactions, card);
    return el('button', { type: 'button', class: 'fund card-row', dataset: { account: card.id }, onclick: () => A.openAccountSheet(card.id) },
      A.icons.node(A.icons.account(card.id), card.icon),
      el('span', { class: 'tx-title' }, card.name),
      el('span', { class: 'tx-amount' + (A.mainEquivText(balance, card.currency) ? ' stacked' : '') + (balance < 0 && !A.privacy.hidden ? ' negative' : '') }, A.money(balance, card.currency), A.mainNote ? A.mainNote(balance, card.currency) : null),
      /* Baris sendiri selebar kartu, supaya tanggal dan jamnya muat. */
      el('span', { class: 'tx-sub card-when' }, el('span', null, C.updatedText(card, data.transactions))));
  }
  function cardList(data, full) {
    return el('ul', { class: 'list cards' }, C.list(data.settings).map((card) => el('li', { class: 'card-item', dataset: { account: card.id } },
      cardRow(card, data),
      full && card.number ? A.ui.numberLine(card) : null,
      full ? C.actions(card) : null)));
  }

  /* Di Beranda hanya saldonya; tombol-tombolnya ada di menu Dana. */
  C.section = function () {
    const t = A.t;
    const data = A.store.data;
    if (!C.list(data.settings).length) return null;
    return A.section(t('card.title'), A.linkButton(t('card.manage'), () => {
      A.prefs.fundTab = 'dana';
      A.savePrefs();
      A.go('dana');
    }), cardList(data, false));
  };

  C.fundSection = function () {
    const data = A.store.data;
    return C.list(data.settings).length ? A.foldSection('emoney', A.t('card.title'), C.list(data.settings).length, null, cardList(data, true)) : null;
  };
})();
