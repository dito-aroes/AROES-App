/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : demo.js
 * Fungsi : Mode Demo untuk mencoba-coba: data contoh di ruang simpan
 *          terpisah ('demo.…', lihat util.js) dan "server tiruan" di HP.
 * Keamanan: selama Mode Demo tidak ada satu pun permintaan ke Google
 *          Sheet, dan data asli di HP ini tidak dibaca maupun diubah.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const S = A.store;
  const D = (A.demo = {});
  const ATTACHMENTS = 'arus-lampiran-demo';

  const pad = (n) => String(n).padStart(2, '0');
  const stamp = (daysAgo) => new Date(Date.now() - daysAgo * 86400000).toISOString();
  const dayAgo = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return A.today(d); };
  /* Tanggal di bulan berjalan: paling jauh tanggal 1. */
  const thisMonth = (n) => dayAgo(Math.min(n, new Date().getDate() - 1));
  /* Tanggal tertentu pada bulan ke-m sebelum bulan ini. */
  const monthsAgo = (m, date) => { const d = new Date(); return A.today(new Date(d.getFullYear(), d.getMonth() - m, date)); };
  const monthName = () => A.today().slice(0, 7).replace('-', '');

  /* Contoh ringkasan: minggu yang berakhir kemarin. */
  function sampleWeek() {
    const end = dayAgo(1);
    return {
      key: end, from: A.addDays(end, -6), to: end, at: stamp(1), currency: 'IDR', quiet: false, score: 78, prevScore: 72,
      count: 18, days: 6, spend: 2140000, prevSpend: 2430000, daily: [310000, 520000, 280000, 640000, 130000, 190000, 70000],
      cards: [
        { r: 'bud_over', tone: 'urgent', v: 0, p: { id: 'transportasi', pct: 115, left: 12, over: 150000, code: 'IDR' } },
        { r: 'rem_late', tone: 'urgent', v: 1, p: { name: 'Servis AC', days: 3, n: 1, id: 'demo-rem-servis' } },
        { r: 'hab_diligent', tone: 'praise', v: 0, p: { n: 6 } }
      ],
      goal: { r: 'goal_on', tone: 'goal', v: 0, p: { kind: 'darurat', name: '', code: 'IDR', pct: 26, remain: 33000000, perMonth: 2750000, due: A.addMonths(A.today(), 12).slice(0, 7) } }
    };
  }

  /* ---------- Data contoh ---------- */
  D.build = function () {
    const d = S.fresh();
    let n = 0;
    const put = (op) => S.applyOp(d, Object.assign({ opId: 'demo-op-' + ++n }, op));
    const settings = (patch) => put({ type: 'settings', patch: patch });

    const account = (id, extra) => settings({ account: Object.assign({ id: id, active: true, openingDate: monthsAgo(6, 1), openingAt: stamp(190) }, extra) });
    account('mybca', { opening: 8500000, number: '1234567890' });
    account('livin', { opening: 4200000 });
    account('gopay', { opening: 650000 });
    account('dana', { opening: 300000 });
    account('tunai', { opening: 900000 });
    account('talangan', {});
    account('a_demokartu', { name: 'Kartu Kredit Demo', kind: 'kartu', opening: 0, limit: 10000000, number: '4421' });
    account('a_demodepo', { name: 'Deposito Demo', kind: 'deposito', opening: 15000000 });
    /* Sumber tambahan supaya halaman Dana terisi penuh. */
    account('a_demojago', { name: 'Bank Jago (Demo)', kind: 'bank', opening: 6200000, number: '5012345678' });
    account('a_demoovo', { name: 'OVO (Demo)', kind: 'ewallet', opening: 250000, number: '081234567801' });
    account('a_demospay', { name: 'ShopeePay (Demo)', kind: 'ewallet', opening: 180000 });
    account('a_demoflazz', { name: 'BCA Flazz (Demo)', kind: 'emoney', opening: 75000, number: '0145011001230001' });
    account('a_demotabung', { name: 'Tabungan Liburan (Demo)', kind: 'tabungan', opening: 9500000 });
    account('a_demoinvest', { name: 'Akun Investasi (Demo)', kind: 'investasi', opening: 21000000 });
    account('a_demopaylater', { name: 'PayLater (Demo)', kind: 'kartu', opening: 0, limit: 5000000, number: '7788' });
    account('a_demousd', { name: 'Tabungan USD (Demo)', kind: 'bank', currency: 'USD', opening: 750 });

    const rates = { USD: 16250, SGD: 12100, JPY: 106 };
    settings({ rates: rates });
    d.rates = { idr: rates, updatedAt: stamp(0), error: '' };
    settings({ profile: { name: 'Demo', birthdate: '1992-04-18' } });
    settings({ customCategories: [{ id: 'c_demohewan', name: 'Peliharaan', type: 'pengeluaran' }] });
    settings({ assetKinds: [{ id: 'k_demokoleksi', name: 'Koleksi', type: 'aset' }] });
    settings({ income: { amount: 15000000, currency: 'IDR' }, country: 'ID', onboarded: true });
    settings({ goals: [{ kind: 'darurat', name: '', target: 45000000, saved: 12000000, due: A.addMonths(A.today(), 12).slice(0, 7), currency: 'IDR' }] });
    [['makan', 2000000], ['transportasi', 1000000], ['belanja', 1500000], ['hiburan', 600000], ['tagihan', 800000], ['kesehatan', 400000], ['_sisa', 6000000]].forEach((b) => settings({ budget: { id: b[0], amount: b[1], currency: 'IDR' } }));
    settings({ safe: { payday: 25 } });
    settings({ watchlist: [{ id: 'w_demobbri', kind: 'saham', symbol: 'BBRI' }, { id: 'w_demoeth', kind: 'kripto', symbol: 'eth' }] });

    const tx = (date, type, amount, category, extra) => {
      const id = 'demo-tx-' + pad(++n) + '-000000';
      put({ type: 'txAdd', tx: Object.assign({
        id: id, date: date, time: pad(8 + (n % 12)) + ':' + pad((n * 7) % 60), type: type, amount: amount, fee: 0, category: category,
        note: '', source: 'manual', merchant: '', review: false, raw: '', account: 'mybca', toAccount: '', currency: 'IDR',
        toAmount: 0, toCurrency: '', reminderId: '', createdAt: stamp(0), updatedAt: stamp(0)
      }, extra) });
      return id;
    };
    /* Lima bulan ke belakang, supaya grafik dan rata-rata ada isinya. */
    for (let m = 5; m >= 1; m--) {
      tx(monthsAgo(m, 25), 'pemasukan', 15000000, 'gaji', { note: 'Gaji (demo)' });
      tx(monthsAgo(m, 2), 'pengeluaran', 2500000, 'rumah', { note: 'Kontrakan', account: 'livin', fee: 6500 });
      tx(monthsAgo(m, 5), 'pengeluaran', 380000 + m * 21000, 'tagihan', { note: 'Listrik', fee: 2500 });
      tx(monthsAgo(m, 18), 'pindah', 700000, 'antar_rekening', { account: 'mybca', toAccount: 'a_demokartu', note: 'Bayar kartu kredit' });
      tx(monthsAgo(m, 20), 'pindah', 600000, 'topup', { toAccount: 'gopay', fee: 1000 });
    }
    tx(monthsAgo(2, 12), 'pemasukan', 2500000, 'bonus', { note: 'Bonus proyek' });
    /* Pengeluaran harian enam bulan ke belakang (bulan berjalan tetap tulisan tangan di bawah).
       Pola acak bertanda tetap: isinya sama setiap dibuka. */
    let seed = 20261206;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const pick = (list) => list[Math.floor(rnd() * list.length)];
    const rp = (low, high) => Math.round((low + rnd() * (high - low)) / 500) * 500;
    const shops = ['WARUNG CONTOH', 'KOPI SENJA', 'BAKSO PAK DE', 'NASI PADANG SEDERHANA', 'ROTI BAKAR 88', 'AYAM GEPREK', 'SOTO LAMONGAN', 'MIE GACOAN CONTOH'];
    const stores = ['TOKO CONTOH', 'MINIMARKET 24', 'SUPERMARKET SEGAR', 'TOKO BAJU RIA', 'MARKETPLACE CONTOH', 'APOTEK SEHAT'];
    const payers = ['mybca', 'gopay', 'gopay', 'dana', 'a_demoovo', 'tunai', 'a_demojago', 'a_demospay'];
    const monthStart = new Date().getDate();
    for (let back = 180; back >= monthStart; back--) {
      const day = dayAgo(back);
      const weekday = new Date(day + 'T12:00:00').getDay();
      const weekend = weekday === 0 || weekday === 6;
      tx(day, 'pengeluaran', rp(15000, 60000), 'makan', { merchant: pick(shops), account: pick(payers) });
      if (rnd() < 0.7) tx(day, 'pengeluaran', rp(20000, 110000), 'makan', { merchant: pick(shops), account: pick(payers) });
      if (rnd() < 0.55) tx(day, 'pengeluaran', rp(10000, 55000), 'transportasi', { note: pick(['Ojek online', 'Parkir', 'Bensin', 'KRL', 'TransJakarta']), account: pick(['gopay', 'gopay', 'tunai', 'a_demoflazz']) });
      if (rnd() < (weekend ? 0.65 : 0.12)) tx(day, 'pengeluaran', rp(80000, 650000), 'belanja', { merchant: pick(stores), account: pick(['a_demokartu', 'a_demopaylater', 'a_demojago', 'mybca']) });
      if (rnd() < 0.13) tx(day, 'pengeluaran', rp(30000, 300000), 'hiburan', { note: pick(['Bioskop', 'Langganan streaming', 'Game', 'Konser kecil']), account: pick(['dana', 'a_demoovo', 'a_demokartu']) });
      if (rnd() < 0.05) tx(day, 'pengeluaran', rp(60000, 420000), 'kesehatan', { note: pick(['Obat', 'Dokter umum', 'Vitamin']), account: 'mybca' });
      if (rnd() < 0.03) tx(day, 'pengeluaran', rp(150000, 700000), 'pendidikan', { note: pick(['Kursus online', 'Buku']), account: 'a_demojago' });
      if (rnd() < 0.04) tx(day, 'pengeluaran', rp(40000, 200000), 'c_demohewan', { note: 'Perlengkapan kucing', account: 'dana' });
      if (back % 10 === 0) tx(day, 'pindah', 800000, 'topup', { account: 'mybca', toAccount: 'gopay', fee: 1000 });
      if (back % 12 === 0) { tx(day, 'pindah', 500000, 'topup', { account: 'mybca', toAccount: 'dana', fee: 1000 }); tx(day, 'pindah', 400000, 'topup', { account: 'a_demojago', toAccount: 'a_demoovo', fee: 1000 }); }
      if (back % 15 === 0) tx(day, 'pindah', 150000, 'topup', { account: 'mybca', toAccount: 'a_demoflazz', fee: 1000 });
      if (back % 14 === 0) tx(day, 'pindah', 500000, 'tarik_tunai', { account: 'mybca', toAccount: 'tunai' });
      if (back % 20 === 0) tx(day, 'pindah', 600000, 'antar_rekening', { account: 'mybca', toAccount: 'a_demopaylater', note: 'Bayar PayLater' });
      if (back % 30 === 0) tx(day, 'pindah', 1000000, 'antar_rekening', { account: 'mybca', toAccount: 'a_demotabung', note: 'Nabung liburan' });
    }
    for (let m = 5; m >= 1; m--) tx(monthsAgo(m, 1), 'pindah', 3000000, 'antar_rekening', { account: 'mybca', toAccount: 'livin', note: 'Isi saldo rekening rumah' });
    /* Bulan berjalan: makan mendekati batas, transportasi melewati batas. */
    tx(thisMonth(9), 'pemasukan', 15000000, 'gaji', { note: 'Gaji (demo)' });
    tx(thisMonth(4), 'pengeluaran', 2500000, 'rumah', { note: 'Kontrakan', account: 'livin', fee: 6500 });
    tx(thisMonth(3), 'pengeluaran', 1250000, 'makan', { note: 'Makan keluarga' });
    tx(thisMonth(2), 'pengeluaran', 380000, 'makan', { merchant: 'WARUNG CONTOH', account: 'gopay' });
    tx(thisMonth(2), 'pengeluaran', 1150000, 'transportasi', { note: 'Servis motor' });
    tx(thisMonth(1), 'pengeluaran', 689000, 'belanja', { account: 'a_demokartu', merchant: 'TOKO CONTOH' });
    tx(thisMonth(1), 'pengeluaran', 185000, 'c_demohewan', { note: 'Makanan kucing', account: 'dana' });
    tx(thisMonth(1), 'pindah', 500000, 'tarik_tunai', { toAccount: 'tunai' });
    tx(thisMonth(1), 'pindah', 300000, 'antar_rekening', { toAccount: 'talangan', note: 'Talangin Budi (contoh)' });
    tx(thisMonth(0), 'pengeluaran', 12.5, 'hiburan', { account: 'a_demousd', currency: 'USD', note: 'Langganan musik' });
    const review = tx(thisMonth(0), 'pengeluaran', 48000, 'makan', { merchant: 'KOPI SENJA', source: 'myBCA', review: true, raw: 'Pembayaran Rp48.000 ke KOPI SENJA berhasil. (contoh)' });

    const reminder = (id, title, inDays, extra) => put({ type: 'remAdd', reminder: Object.assign({
      id: id, title: title, dueDate: dayAgo(-inDays), category: 'tagihan', estCost: 0, repeatEvery: 0, repeatUnit: '', offsets: [7, 3, 1],
      location: '', link: '', phone: '', note: '', status: 'aktif', createdAt: stamp(100), updatedAt: stamp(0), autoNext: false, anchor: dayAgo(-inDays),
      notifyTime: '', currency: 'IDR', autoDebit: false, debitAccount: '', debitHold: '', duration: '', scope: ''
    }, extra) });
    reminder('demo-rem-servis', 'Servis AC', -3, { category: 'rumah', estCost: 150000, repeatEvery: 3, repeatUnit: 'bulan', location: 'Jl. Contoh 5' });
    reminder('demo-rem-listrik', 'Listrik', 3, { estCost: 420000, repeatEvery: 1, repeatUnit: 'bulan', autoDebit: true, debitAccount: 'mybca' });
    reminder('demo-rem-internet', 'Internet rumah', 9, { estCost: 375000, repeatEvery: 1, repeatUnit: 'bulan' });
    reminder('demo-rem-pajak', 'Pajak motor', 20, { category: 'transportasi', estCost: 385000, link: 'https://example.com/pajak' });
    reminder('demo-rem-bpjs', 'BPJS Kesehatan', 14, { category: 'kesehatan', estCost: 150000, repeatEvery: 1, repeatUnit: 'bulan' });
    reminder('demo-rem-asuransi', 'Premi asuransi', 27, { estCost: 650000, repeatEvery: 1, repeatUnit: 'bulan' });
    reminder('demo-rem-stream', 'Langganan streaming', 6, { category: 'hiburan', estCost: 54000, repeatEvery: 1, repeatUnit: 'bulan' });
    reminder('demo-rem-arisan', 'Arisan keluarga', 11, { category: 'keluarga', estCost: 300000, repeatEvery: 1, repeatUnit: 'bulan' });
    reminder('demo-rem-gigi', 'Kontrol gigi', 34, { category: 'kesehatan', estCost: 250000 });
    /* Riwayat pengingat yang sudah dibayar. */
    for (let m = 3; m >= 1; m--) {
      const paid = tx(monthsAgo(m, 10), 'pengeluaran', 375000, 'tagihan', { note: 'Internet rumah', reminderId: 'demo-rem-internet' });
      d.reminderLog.push({ id: 'demo-log-' + m, reminderId: 'demo-rem-internet', title: 'Internet rumah', dueDate: monthsAgo(m, 10), doneDate: monthsAgo(m, 10), cost: 375000, fee: 0, currency: 'IDR', estCost: 375000, txId: paid, assetId: '', note: '', action: '', createdAt: stamp(m * 30) });
    }

    const asset = (id, kind, symbol, name, qty, avgPrice, price) => put({ type: 'assetAdd', asset: {
      id: id, kind: kind, symbol: symbol, name: name, qty: qty, avgPrice: avgPrice, price: price, priceAt: price ? stamp(2) : '', currency: 'IDR', note: '', createdAt: stamp(150), updatedAt: stamp(2)
    } });
    asset('demo-aset-bbca', 'saham', 'BBCA', 'Bank Central Asia', 500, 9100, 0);
    asset('demo-aset-btc', 'kripto', 'btc', 'Bitcoin', 0.012, 950000000, 0);
    asset('demo-aset-emas', 'emas', '', 'Emas batangan', 10, 1450000, 1720000);
    asset('demo-aset-rd', 'reksadana', '', 'Reksa Dana Contoh', 2500, 1500, 1618);
    asset('demo-aset-bbri', 'saham', 'BBRI', 'Bank Rakyat Indonesia', 800, 4350, 0);
    asset('demo-aset-tlkm', 'saham', 'TLKM', 'Telkom Indonesia', 1000, 3420, 0);
    asset('demo-aset-antm', 'saham', 'ANTM', 'Aneka Tambang', 600, 1620, 0);
    asset('demo-aset-eth', 'kripto', 'eth', 'Ethereum', 0.4, 38500000, 0);
    asset('demo-aset-kol', 'k_demokoleksi', '', 'Koleksi jam (contoh)', 1, 2500000, 3100000);

    /* Tagihan bersama: dua tagihan, satu sudah sebagian dibayar. */
    const dinner = tx(dayAgo(2), 'pengeluaran', 480000, 'makan', { note: 'Makan malam bareng' });
    const trip = tx(dayAgo(9), 'pengeluaran', 900000, 'transportasi', { note: 'Sewa mobil akhir pekan' });
    const paidIn = tx(dayAgo(5), 'pemasukan', 150000, 'transfer_masuk', { note: 'Dari Rina: Sewa mobil akhir pekan' });
    const debt = (id, bill, txId, title, date, friend, amount, payments, direction) => put({ type: 'debtAdd', debt: {
      id: id, billId: bill, txId: txId, title: title, date: date, friend: friend, direction: direction || 'they', amount: amount, currency: 'IDR',
      paid: payments.reduce((x, p) => x + p.amount, 0), payments: payments, status: payments.reduce((x, p) => x + p.amount, 0) >= amount ? 'paid' : 'open', createdAt: stamp(1), updatedAt: stamp(1)
    } });
    debt('demo-utang-1', 'demo-bill-1', dinner, 'Makan malam bareng', dayAgo(2), 'Budi', 160000, []);
    debt('demo-utang-2', 'demo-bill-1', dinner, 'Makan malam bareng', dayAgo(2), 'Sari', 160000, []);
    debt('demo-utang-3', 'demo-bill-2', trip, 'Sewa mobil akhir pekan', dayAgo(9), 'Rina', 300000, [{ txId: paidIn, amount: 150000, date: dayAgo(5) }]);
    debt('demo-utang-4', 'demo-bill-2', trip, 'Sewa mobil akhir pekan', dayAgo(9), 'Andi', 300000, []);

    debt('demo-utang-5', 'demo-bill-3', '', 'Makan siang kantor', dayAgo(2), 'Dewi', 85000, [], 'me');
    reminder('rm_demo-bill-3', 'Bayar utang ke Dewi: Makan siang kantor', 5, { estCost: 85000 });

    d.weekly = [sampleWeek()];
    d.inbox = [
      { id: 'n_demo_week', at: stamp(1), kind: 'week', ref: d.weekly[0].key, detail: '3', due: d.weekly[0].key, read: false },
      { id: 'n_demo_tx', at: stamp(0), kind: 'tx', ref: review, detail: 'pengeluaran', due: '', read: false },
      { id: 'n_demo_rem', at: stamp(1), kind: 'rem', ref: 'demo-rem-servis', detail: '0', due: dayAgo(3), read: false },
      { id: 'n_budget_' + monthName() + '_100_transportasi', at: stamp(1), kind: 'budget', ref: 'transportasi', detail: '100', due: dayAgo(1), read: false },
      { id: 'n_demo_rem2', at: stamp(3), kind: 'rem', ref: 'demo-rem-listrik', detail: '3', due: dayAgo(-3), read: true },
      { id: 'n_demo_rem3', at: stamp(4), kind: 'rem', ref: 'demo-rem-bpjs', detail: '7', due: dayAgo(-14), read: true },
      { id: 'n_budget_' + monthName() + '_80_makan', at: stamp(2), kind: 'budget', ref: 'makan', detail: '80', due: dayAgo(2), read: true }
    ];
    d.adjustments = [{ id: 'j_demo00000001', at: stamp(12), date: dayAgo(12), account: 'gopay', currency: 'IDR', before: 415000, after: 400000, note: 'Cocokkan saldo (demo)' }];
    d.version = A.SERVER_LATEST;
    d.resetAt = '';
    d.sheetUrl = '';
    return d;
  };

  /* ---------- Server tiruan ---------- */
  const PRICES = { 'saham:BBCA': 9650, 'saham:BBRI': 4180, 'kripto:btc': 1080000000, 'kripto:eth': 41500000 };
  const priceOf = (kind, symbol) => PRICES[kind + ':' + symbol] || 1000 + Array.from(String(symbol)).reduce((s, c) => s + c.charCodeAt(0), 0) * 7;

  function history() {
    const assets = S.data.assets;
    const days = [];
    for (let back = 180; back >= 1; back--) {
      days.push({ date: dayAgo(back), items: assets.map((a, i) => {
        const market = a.kind === 'saham' || a.kind === 'kripto';
        const base = market ? priceOf(a.kind, a.symbol) : a.price || a.avgPrice;
        /* Naik perlahan dengan sedikit gelombang. */
        const price = Math.round(base * (1 - back * 0.0011 + Math.sin((back + i * 9) / 6) * 0.018));
        return [a.id, a.kind, a.symbol, a.name, a.qty, price, a.currency || 'IDR', a.avgPrice ? A.cents(a.qty * a.avgPrice) : null, market ? 'live' : 'manual'];
      }) });
    }
    return days;
  }

  const devices = () => ({ devices: [
    { id: 'demo-hp', name: 'iphone', current: true, at: stamp(60), seen: stamp(0) },
    { id: 'demo-laptop', name: 'desktop', current: false, at: stamp(20), seen: stamp(3) }
  ] });

  function scanned() {
    return {
      kind: 'receipt', account: 'mybca', date: A.today(), dateFound: true, time: '12:30', text: 'WARUNG CONTOH (hasil scan demo)',
      receipt: { merchant: 'WARUNG CONTOH', items: [{ name: 'Nasi goreng', qty: 2, amount: 50000 }, { name: 'Es teh', qty: 2, amount: 16000 }], tax: 6600, service: 0, other: 0, discount: 0, rounding: 0, total: 72600, totalFound: true, taxIncluded: 0, category: 'makan' },
      transaction: { type: 'pengeluaran', amount: 72600, fee: 0, merchant: 'WARUNG CONTOH', category: 'makan', account: 'mybca', toAccount: '' },
      balances: [], list: []
    };
  }

  D.server = function (action, payload) {
    const answer = (more) => Promise.resolve(Object.assign({ ok: true }, more));
    switch (action) {
      case 'ping': return answer({ version: A.SERVER_LATEST });
      /* Perubahan sudah diterapkan di HP; cukup dibenarkan. */
      case 'sync': return answer({ results: (payload.ops || []).map((op) => ({ opId: op.opId, ok: true })), data: JSON.parse(JSON.stringify(S.data)) });
      case 'market': {
        const quotes = {};
        (payload.items || []).forEach((x) => { quotes[x.kind + ':' + x.symbol] = { price: priceOf(x.kind, x.symbol), currency: 'IDR', name: String(x.symbol).toUpperCase() + ' (demo)', changePct: ((String(x.symbol).length * 37) % 50) / 10 - 2, at: stamp(0), delayed: true }; });
        return answer({ quotes: quotes, errors: {}, at: stamp(0) });
      }
      case 'assetHistory': return answer({ days: history().filter((x) => !payload.since || x.date >= payload.since), at: stamp(0) });
      case 'rates': return answer({ rates: S.data.rates });
      case 'devices':
      case 'deviceRemove': return answer(devices());
      case 'log': return answer({ rows: [
        { at: dayAgo(0) + 'T08:12:00', app: 'myBCA', status: 'tercatat', reason: '', amount: 48000, text: 'Pembayaran Rp48.000 ke KOPI SENJA berhasil. (contoh)' },
        { at: dayAgo(1) + 'T19:40:00', app: 'GoPay', status: 'diabaikan', reason: 'otp', amount: 0, text: 'Notifikasi berisi kode tidak disimpan. (contoh)' }
      ] });
      case 'devlog': return answer({ info: { versi: A.SERVER_LATEST + ' (demo)', catatan: 'server tiruan di HP' }, entries: payload.clear ? [] : [{ at: stamp(0), k: 'info', m: 'Mode Demo: tidak ada permintaan ke server' }] });
      case 'scan': return answer(scanned());
      case 'attDelete': return answer();
      default: return Promise.reject(new A.ApiError('demo_off'));
    }
  };

  /* ---------- Nyalakan dan matikan ---------- */
  const demoKeys = () => Object.keys(localStorage).filter((k) => k.startsWith('demo.'));
  function dropAll() {
    demoKeys().forEach((k) => localStorage.removeItem(k));
    try { if (window.indexedDB) window.indexedDB.deleteDatabase(ATTACHMENTS); } catch (e) { /* tidak apa */ }
  }
  function restart() {
    window.history.replaceState(null, '', location.pathname + location.search);
    location.reload();
  }

  /* Menulis hanya ke kunci berawalan 'demo.'; kunci asli tidak disentuh. */
  D.enter = function () {
    if (A.isDemo) return true;
    try {
      dropAll();
      const write = (key, value) => localStorage.setItem('demo.' + key, JSON.stringify(value));
      const prefs = Object.assign({}, A.prefs, { hidden: false, hideOnOpen: false, period: 'month', from: '', to: '', account: '', pushEndpoint: '', serverNag: '', cardStore: A.prefs.cardStore || 'tokopedia', homeCard: 'dana' });
      write('arus.prefs', prefs);
      write('arus.config', { url: 'demo:', token: 'demo' });
      write('arus.data', D.build());
      write('arus.outbox', []);
      write('arus.lock', { off: true });
      localStorage.setItem(A.DEMO_FLAG, '1');
    } catch (e) {
      A.log('demo', 'gagal dinyalakan: ' + (e.message || e));
      try { dropAll(); } catch (x) { /* penyimpanan diblokir */ }
      return false;
    }
    restart();
    return true;
  };

  D.exit = function () {
    if (!A.isDemo) return;
    localStorage.removeItem(A.DEMO_FLAG);
    dropAll();
    restart();
  };

  D.askExit = async function () {
    const yes = await A.ui.confirm({ title: A.t('demo.offTitle'), text: A.t('demo.offText'), confirmLabel: A.t('demo.off'), danger: false });
    if (yes) D.exit();
  };
  D.askEnter = async function () {
    const waiting = S.outbox.length ? ' ' + A.t('demo.waiting', { n: S.outbox.length }) : '';
    const yes = await A.ui.confirm({ title: A.t('demo.onTitle'), text: A.t('demo.onText') + waiting, confirmLabel: A.t('demo.on'), danger: false });
    if (yes && !D.enter()) A.ui.toast(A.t('demo.failed'), 'error', 8000);
  };

  if (A.isDemo) {
    document.documentElement.classList.add('demo');
    /* Keluar sambungan di Mode Demo berarti keluar dari Mode Demo. */
    S.disconnect = D.exit;
  }
})();
