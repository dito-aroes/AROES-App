/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : halaman-notif.js
 * Fungsi : Daftar notifikasi: transaksi yang tercatat otomatis dan
 *          pengingat, dengan tanda mana yang belum dibaca.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const N = (A.inbox = {});
  A.pages = A.pages || {};
  let filter = 'unread';

  N.list = () => A.store.data.inbox || [];
  N.unread = () => N.list().filter((x) => !x.read);

  const read = (ids) => (ids.length ? A.store.enqueue({ type: 'inboxRead', ids: ids }) : null);
  /* Membuka catatannya dari mana pun berarti notifikasinya sudah dilihat. */
  N.readRef = (kind, ref) => read(N.unread().filter((x) => x.kind === kind && x.ref === ref).map((x) => x.id));
  N.readAll = () => (N.unread().length ? A.store.enqueue({ type: 'inboxRead', all: true }) : null);

  N.when = function (stamp, today) {
    const at = new Date(stamp);
    if (isNaN(at.getTime())) return '';
    const two = (n) => ('0' + n).slice(-2);
    const date = A.today(at);
    const now = today || A.today();
    const clock = A.fmtTime(two(at.getHours()) + ':' + two(at.getMinutes()));
    if (date === now) return A.t('inbox.today', { time: clock });
    if (date === A.addDays(now, -1)) return A.t('inbox.yesterday', { time: clock });
    return A.fmtDate(date, { day: 'numeric', month: 'short', year: date.slice(0, 4) === now.slice(0, 4) ? undefined : 'numeric' }) + ', ' + clock;
  };

  /* Isi baris disusun di HP dari catatannya, jadi nominal ikut disensor. */
  N.describe = function (entry) {
    const t = A.t;
    const data = A.store.data;
    if (entry.kind === 'tx') {
      const x = data.transactions.find((i) => i.id === entry.ref);
      if (!x) return { icon: 'receipt', title: t('inbox.gone'), lines: [], record: null };
      const details = [x.merchant || x.note || A.categoryInfo(x.category, x.type, data.settings).name, A.accountRoute(x, data.settings)];
      return {
        icon: x.type === 'pemasukan' ? 'inbox' : x.type === 'pindah' ? 'swap' : 'send',
        title: x.amount ? t('inbox.tx.' + x.type, { amount: A.money(A.cents(x.amount), A.currencyOf(x)) }) : t('inbox.tx.blank'),
        lines: [details.filter(Boolean).join(', ')], flag: x.review ? t('tx.needsReview') : '', record: x
      };
    }
    if (entry.kind === 'budget') {
      return { icon: 'navChart', title: t('budget.inboxTitle', { name: A.budgetInfo(entry.ref).name }), lines: [t(entry.detail === '100' ? 'budget.inbox100' : 'budget.inbox80')], record: entry };
    }
    if (entry.kind === 'week') {
      const week = A.weekly.find(entry.ref);
      return { icon: 'navChart', title: t('wk.inboxTitle'), lines: [week ? A.weekly.range(week) + '. ' + A.weekly.headline(week) : t('wk.gone')], record: week || null };
    }
    if (entry.kind === 'split') {
      const share = (data.shares || []).find((i) => i.id === entry.ref);
      const member = share && (share.members || []).find((m) => m.id === entry.detail);
      if (!share || !member) return { icon: 'users', title: t('inbox.gone'), lines: [], record: null };
      return { icon: 'users', title: t('split.inboxTitle', { name: member.name }), lines: [share.title], record: share };
    }
    if (entry.kind === 'sync') return { icon: 'wallet', title: t('adj.syncTitle'), lines: [t('adj.inbox', { n: entry.detail })], record: entry };
    if (entry.kind === 'acc') {
      const account = A.accountList(data.settings).find((i) => i.id === entry.ref);
      if (!account) return { icon: 'wallet', title: t('open.accGone'), lines: [], record: null };
      return { icon: 'wallet', title: account.name, lines: [t('inbox.quiet', { n: entry.detail })], record: account };
    }
    const r = data.reminders.find((i) => i.id === entry.ref);
    if (!r) return { icon: 'navReminder', title: t('inbox.gone'), lines: [], record: null };
    const due = A.fmtDate(entry.due, { day: 'numeric', month: 'short' });
    const text = String(entry.detail).indexOf('ad:') === 0 ? t('ad.inbox', { date: due, reason: t('ad.inbox.' + entry.detail.slice(3)) })
      : entry.detail === 'lewat' ? t('inbox.overdue', { date: due })
      : entry.detail === '0' ? t('inbox.dueDay', { date: due }) : t('inbox.before', { n: entry.detail, date: due });
    return { icon: 'navReminder', title: r.title, lines: [text], record: r };
  };

  N.open = function (entry) {
    const found = N.describe(entry);
    if (!entry.read) read([entry.id]);
    if (!found.record) return A.ui.toast(A.t(entry.kind === 'tx' ? 'open.txGone' : entry.kind === 'acc' ? 'open.accGone' : entry.kind === 'week' ? 'wk.gone' : 'open.remGone'), 'info');
    if (entry.kind === 'tx') A.openTxForm({ tx: found.record });
    else if (entry.kind === 'budget') A.showBudgets();
    else if (entry.kind === 'split') A.openFriends();
    else if (entry.kind === 'sync') A.openSyncList();
    else if (entry.kind === 'week') A.weekly.open(entry.ref);
    else if (entry.kind === 'acc') A.openAccountSheet(entry.ref);
    else A.openReminderForm({ reminder: found.record });
  };

  function row(entry) {
    const d = N.describe(entry);
    return el('li', null, el('button', {
      type: 'button', class: 'notif-row' + (entry.read ? '' : ' unread'), dataset: { id: entry.id, kind: entry.kind }, onclick: () => N.open(entry)
    },
    el('span', { class: 'tx-icon' }, A.icon(d.icon)),
    el('span', { class: 'tx-main' },
      el('span', { class: 'notif-title' }, d.title),
      d.lines.map((line) => el('span', { class: 'notif-line' }, line)),
      el('span', { class: 'notif-when' }, N.when(entry.at), d.flag ? el('em', { class: 'badge warn' }, d.flag) : null)),
    entry.read ? null : el('span', { class: 'notif-dot', role: 'img', 'aria-label': A.t('inbox.unreadOne') })));
  }

  A.pages.notif = {
    render: function (root) {
      const t = A.t;
      const all = N.list();
      const unread = N.unread();
      const shown = filter === 'unread' ? unread : all;
      const tabs = A.ui.segmented([
        { value: 'unread', label: t('inbox.unread') + (unread.length ? ' (' + unread.length + ')' : '') },
        { value: 'all', label: t('inbox.all') }
      ], filter, (v) => { filter = v; A.refresh(); }, t('inbox.title'));
      root.replaceChildren(...[
        A.pageHead(t('inbox.title'), A.eyeButton()),
        tabs,
        unread.length ? el('button', { type: 'button', class: 'text-btn notif-all', onclick: () => { N.readAll(); A.refresh(); } }, t('inbox.readAll')) : null,
        shown.length ? el('ul', { class: 'list notifs' }, shown.map(row))
          : A.ui.empty('bell', t(filter === 'unread' ? 'inbox.noneUnread' : 'inbox.none'), t('inbox.noneText')),
        el('p', { class: 'footnote' }, t('inbox.note'))
      ].filter(Boolean));
    }
  };
})();
