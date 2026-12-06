/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : mutasi.js
 * Fungsi : Mengimpor mutasi bulanan bank (myBCA dan Livin' by Mandiri).
 *          PDF dibaca di HP ini (pdfjs.js), tidak dikirim ke mana pun.
 *          Foto atau screenshot dibaca OCR di akun Google pemilik, sama
 *          seperti "Catat dari Foto". Tidak ada yang disimpan sebelum
 *          diperiksa dan disetujui.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const el = A.el;
  const M = (A.statement = {});

  const cents = (n) => Math.round(n * 100) / 100;
  const MONTHS = { jan: 1, feb: 2, peb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, nop: 11, dec: 12, des: 12 };
  const iso = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  /* Nomor panjang (rekening, kartu, HP) tidak ikut tersimpan di catatan. */
  const mask = (s) => String(s).replace(/\d{8,}/g, (n) => '••••' + n.slice(-4)).replace(/\s+/g, ' ').trim();

  function finish(out) {
    const sum = (dir) => cents(out.rows.filter((r) => r.dir === dir).reduce((n, r) => n + r.amount, 0));
    out.in = sum('in');
    out.out = sum('out');
    const dates = out.rows.map((r) => r.date).filter(Boolean).sort();
    out.from = dates[0] || '';
    out.to = out.to || dates[dates.length - 1] || '';
    out.ok = out.rows.length > 0 && out.opening !== null && out.closing !== null && Math.abs(cents(out.opening + out.in - out.out - out.closing)) < 0.005;
    return out;
  }

  /* ---------- BCA "Rekening Tahapan" ----------
     pages: per halaman daftar { x, y, s } (y makin besar makin atas). */
  M.parseBca = function (pages) {
    const money = (s) => Number(s.replace(/,/g, ''));
    const MONEY = /^\d{1,3}(,\d{3})*\.\d\d$/;
    const all = pages.flat().map((i) => i.s).join(' ');
    const period = all.match(/(JANUARI|FEBRUARI|MARET|APRIL|MEI|JUNI|JULI|AGUSTUS|SEPTEMBER|OKTOBER|NOVEMBER|DESEMBER)\s+(20\d\d)/i);
    if (!period) return null;
    const month = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des'].indexOf(period[1].slice(0, 3).toLowerCase()) + 1;
    const year = Number(period[2]);
    const rows = [];
    let opening = null;
    let closing = null;
    let current = null;
    pages.forEach((items) => {
      const sorted = items.slice().sort((a, b) => b.y - a.y || a.x - b.x);
      const lines = [];
      sorted.forEach((i) => {
        const last = lines[lines.length - 1];
        if (last && Math.abs(last.y - i.y) <= 3) last.items.push(i);
        else lines.push({ y: i.y, items: [i] });
      });
      let inTable = false;
      let amountX = 340;
      let balanceX = 480;
      current = null;
      for (const line of lines) {
        const list = line.items.sort((a, b) => a.x - b.x);
        const text = list.map((i) => i.s).join(' ');
        const head = list.find((i) => /^SALDO$/.test(i.s.trim()) && list.some((j) => /TANGGAL/.test(j.s)));
        if (head) {
          inTable = true;
          const m = list.find((i) => /MUTASI/.test(i.s));
          if (m) amountX = m.x - 45;
          balanceX = head.x - 20;
          continue;
        }
        const total = text.match(/SALDO (AWAL|AKHIR)\s*:\s*([\d,]+\.\d\d)/);
        if (total) {
          if (total[1] === 'AWAL') opening = money(total[2]);
          else closing = money(total[2]);
          current = null;
          inTable = false;
          continue;
        }
        if (!inTable) continue;
        if (/Bersambung|MUTASI (CR|DB)\s*:/.test(text)) { current = null; inTable = false; continue; }
        const date = list[0].x < 80 && list[0].s.trim().match(/^(\d\d)\/(\d\d)\b/);
        const desc = [];
        let amount = null;
        let debit = false;
        list.forEach((i, n) => {
          const s = i.s.trim();
          const withDb = s.match(/^([\d,]+\.\d\d)\s*(DB|CR)?$/);
          if (i.x >= amountX && i.x < balanceX && withDb && MONEY.test(withDb[1])) { amount = money(withDb[1]); if (withDb[2] === 'DB') debit = true; return; }
          if (i.x >= amountX && /^(DB|CR)$/.test(s)) { if (s === 'DB') debit = true; return; }
          if (i.x >= balanceX && MONEY.test(s)) return;
          if (n === 0 && date) { const rest = s.slice(5).trim(); if (rest) desc.push(rest); return; }
          /* Kolom CBG (kode cabang) dilewati. */
          if (i.x > 290 && i.x < amountX && /^\d{4}$/.test(s)) return;
          desc.push(s);
        });
        if (date) {
          if (desc.join(' ').startsWith('SALDO AWAL')) {
            const first = list.map((i) => i.s.trim()).filter((s) => MONEY.test(s)).pop();
            if (first && opening === null) opening = money(first);
            current = null;
          } else if (amount !== null) {
            const m = Number(date[2]);
            current = { date: iso(m > month ? year - 1 : year, m, Number(date[1])), amount: amount, dir: debit ? 'out' : 'in', desc: desc };
            rows.push(current);
          }
        } else if (current) current.desc.push(...desc);
      }
    });
    rows.forEach((r) => {
      /* Baris kode transaksi dan angka ulangan tidak berguna sebagai catatan. */
      r.desc = mask(r.desc.filter((s) => s !== '-' && !/^\d+\.\d\d$/.test(s) && !/^\d{4}\/[A-Z]+\/WS\d+$/.test(s) && !/^TANGGAL ?:/.test(s) && !/^TGL: /.test(s))
        .join(' ').replace(/\b00000\.00/g, '')).slice(0, 120);
    });
    return finish({ bank: 'bca', rows: rows, opening: opening, closing: closing, to: '' });
  };

  /* ---------- Mandiri e-Statement ----------
     text: teks dari PDF atau OCR. Susunan hasil OCR tidak selalu per baris,
     jadi nominal dan arahnya dipastikan dari rantai saldo berjalan. */
  /* nums: semua angka uang menurut urutan teks. Mencari n saldo berurutan yang
     selisihnya masing-masing ada sebagai nominal tersendiri. */
  const same = (a, b) => Math.abs(a - b) < 0.005;
  /* Kotak ringkasan: empat angka dengan awal + masuk - keluar = akhir. */
  function summaryOf(nums) {
    const head = nums.slice(0, 8);
    for (let a = 0; a < head.length; a++) for (let b = 0; b < head.length; b++) for (let c = 0; c < head.length; c++) for (let d = 0; d < head.length; d++) {
      if (new Set([a, b, c, d]).size < 4 || head[a].sign || head[d].sign || head[b].sign < 0) continue;
      if (same(head[a].value + head[b].value - head[c].value, head[d].value) && a < d && b < c) return { at: [a, b, c, d], opening: head[a].value, closing: head[d].value };
    }
    /* OCR per kolom bisa menaruh ringkasan sesudah tabel: dikenali dari tanda + dan -. */
    for (let b = 0; b < nums.length; b++) for (let c = b + 1; c < nums.length && nums[b].sign > 0; c++) {
      if (nums[c].sign >= 0) continue;
      for (let a = 0; a < nums.length; a++) {
        if (nums[a].sign) continue;
        const d = nums.findIndex((t, x) => x > a && !t.sign && same(nums[a].value + nums[b].value - nums[c].value, t.value));
        if (d >= 0 && Math.abs(d - a) <= 3 && Math.abs(c - b) <= 2) return { at: [a, b, c, d], opening: nums[a].value, closing: nums[d].value };
      }
    }
    return null;
  }
  function chain(nums, n, summary, labelled) {
    const plain = nums.filter((t) => !t.sign).map((t) => t.value);
    /* Halaman berringkasan harus mulai dari saldo awal tercetak; halaman lanjutan dihitung mundur. */
    const starts = summary ? [summary.opening] : plain.slice(0, labelled ? 1 : plain.length);
    if (!labelled && n > 1) nums.forEach((t) => { if (t.sign) nums.forEach((u) => { if (!u.sign) starts.push(cents(u.value - t.sign * t.value)); }); });
    const skip = summary ? summary.at : [];
    let budget = 40000;
    const used = new Set();
    function walk(prev, after, i, out) {
      if (i === n) return out;
      for (let j = after + 1; j < nums.length; j++) {
        if (nums[j].sign || used.has(j) || --budget < 0) continue;
        const diff = cents(nums[j].value - prev);
        const way = diff < 0 ? -1 : 1;
        /* Nominal tanpa tanda selalu tercetak sebelum saldonya. */
        const fits = (t, k) => k !== j && !used.has(k) && same(t.value, Math.abs(diff)) && (t.sign ? !diff || t.sign === way : k < j);
        let k = nums.findIndex((t, x) => t.sign && fits(t, x));
        if (k < 0) k = nums.findIndex(fits);
        if (k < 0) continue;
        used.add(j); used.add(k);
        const found = walk(nums[j].value, j, i + 1, out.concat({ diff: diff, balance: nums[j].value }));
        if (found) return found;
        used.delete(j); used.delete(k);
      }
      return null;
    }
    for (const start of starts) {
      if (start < 0 || budget < 0) continue;
      used.clear();
      skip.forEach((i) => used.add(i));
      /* Saldo awal yang tercetak tidak boleh dipakai lagi sebagai saldo baris. */
      const at = nums.findIndex((t) => !t.sign && same(t.value, start));
      if (at >= 0) used.add(at);
      const found = walk(start, -1, 0, []);
      if (found) return { opening: start, steps: found };
    }
    return null;
  }

  M.parseMandiri = function (text) {
    const MONTH = '(Jan|Feb|Peb|Mar|Apr|May|Mei|Jun|Jul|Aug|Agu|Agt|Sep|Oct|Okt|Nov|Nop|Dec|Des)[a-z]*';
    const DATE = new RegExp('(?<!\\d)(\\d{1,2})\\s*' + MONTH + '\\s*(20\\d\\d)(?!\\d)', 'gi');
    const day = (m) => iso(Number(m[3]), MONTHS[m[2].toLowerCase()], Number(m[1]));
    /* Spasi khusus dan aneka tanda minus dari OCR diseragamkan. */
    let body = String(text || '').replace(/[^\S\n]/g, ' ').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\uFF0B/g, '+');
    const period = body.match(new RegExp(DATE.source + '\\s*-\\s*' + DATE.source, 'i'));
    const iso2 = (n) => iso(Number(period[n + 2]), MONTHS[period[n + 1].toLowerCase()], Number(period[n]));
    const end = period ? iso2(4) : '';
    const from = period ? iso2(1) : '';
    if (period) body = body.replace(period[0], ' ');
    body = body.replace(/(Dicetak pada|Issued on)[^\n]*?\d{1,2} ?[A-Za-z]+ ?20\d\d/gi, ' ');
    /* Teks tidak dipotong di "batas akhir": OCR bisa menaruh kolom angka sesudahnya.
       Penafian di bawahnya tidak memuat tanggal maupun nominal. */
    const last = /ini adalah batas/i.test(body);
    /* Tanggal cetak bisa terpisah dari labelnya: hanya tanggal dalam periode yang dipakai. */
    let dates = Array.from(body.matchAll(DATE)).filter((m) => !period || (day(m) >= from && day(m) <= end));
    /* Setiap baris tabel punya jam: tanggal kepala yang ikut terhitung dibuang. */
    const times = (body.match(/\d\d[:.]\d\d[:.]\d\d/g) || []).length;
    if (times && dates.length > times) dates = dates.slice(-times);
    if (!dates.length) return null;
    const MONEY = /(?<![\d.,])([+-] ?)?(\d{1,3}(?:[.,]\d{3})*),(\d\d)(?!\d)/g;
    const nums = Array.from(body.matchAll(MONEY)).map((m) => ({
      at: m.index, sign: m[1] ? (m[1][0] === '-' ? -1 : 1) : 0, value: Number(m[2].replace(/[.,]/g, '')) + Number(m[3]) / 100
    }));
    /* Per kolom, judul baris bisa tercetak di atas tanggalnya: dikembalikan ke baris itu. */
    const TITLE = /\n[ ]*(Transfer BI Fast|Pembayaran QR|Biaya transaksi bank|Pendebitan otomatis)[ ]*(?:\n[ ]*\d{1,3}[ ]*)?\n[ ]*$/i;
    const titles = dates.map((d) => TITLE.exec(body.slice(0, d.index)));
    const rowsOf = (values) => dates.map((d, i) => {
      const stop = i + 1 < dates.length ? (titles[i + 1] ? titles[i + 1].index : dates[i + 1].index) : body.length;
      const part = ((titles[i] ? titles[i][1] + ' ' : '') + body.slice(d.index + d[0].length, stop))
        .replace(MONEY, ' ').replace(/\d\d[:.]\d\d[:.]\d\d( ?WIB)?/g, ' ').replace(/^\s*\d{1,3}\s*$/gm, ' ')
        .split(/PT Bank Mandiri|ini adalah batas|Disclaimer|Saldo Awal|Nominal \(IDR\)/i)[0];
      return { date: day(d), amount: Math.abs(values[i]), dir: values[i] < 0 ? 'out' : 'in', desc: mask(part).slice(0, 120) };
    });
    let rows = null;
    let opening = null;
    let closing = null;
    const labelled = /saldo awal|initial balance/i.test(body);
    const summary = labelled ? summaryOf(nums) : null;
    const page = /(\d+) ?(?:dari|of) ?(\d+)/i.exec(String(text || ''));
    const solved = chain(nums, dates.length, summary, labelled);
    if (solved) {
      rows = rowsOf(solved.steps.map((s) => s.diff));
      opening = solved.opening;
      closing = solved.steps[solved.steps.length - 1].balance;
    } else {
      /* Saldo tidak utuh: pakai tanda +/-; layar periksa memberi peringatan bila tidak cocok. */
      let signed = nums.filter((t) => t.sign);
      /* Ringkasan "Dana Masuk" dan "Dana Keluar" berada di atas tabel. */
      if (signed.length === dates.length + 2) signed = signed.slice(2);
      let values = signed.length === dates.length ? signed.map((t) => t.sign * t.value) : null;
      if (!values) {
        /* Sebagian angka salah terbaca: ambil nominal di tiap baris tanggal, untuk diperiksa. */
        const parts = dates.map((d, i) => nums.filter((t) => t.at > d.index && (i + 1 === dates.length || t.at < dates[i + 1].index)));
        if (dates.length < 2 || !parts.every((list) => list.length === 2 || (list.length === 1 && list[0].sign))) return null;
        values = parts.map((list) => { const t = list.find((x) => x.sign) || list[0]; return (t.sign || -1) * t.value; });
      }
      rows = rowsOf(values);
      const plain = nums.filter((t) => !t.sign).map((t) => t.value);
      opening = plain.length ? plain[0] : null;
      if (opening !== null) {
        const expect = cents(rows.reduce((n, r) => n + (r.dir === 'in' ? r.amount : -r.amount), opening));
        closing = plain.slice(1).some((v) => Math.abs(v - expect) < 0.005) ? expect : plain[plain.length - 1];
      }
    }
    /* Satu halaman penuh yang saldo akhirnya meleset berarti ada baris yang terlewat. */
    if (summary && page && page[2] === '1') closing = summary.closing;
    /* Halaman yang bukan terakhir: saldonya berlaku sampai baris terakhirnya saja. */
    const to = !last && page && Number(page[1]) < Number(page[2]) ? rows[rows.length - 1].date : end;
    /* Baris Rp0 (misalnya biaya yang dibebaskan) tidak perlu dicatat. */
    return finish({ bank: 'mandiri', rows: rows.filter((r) => r.amount > 0), opening: opening, closing: closing, to: to });
  };

  /* ---------- Screenshot daftar riwayat (tanpa saldo) ---------- */
  const WHEN = /\b(\d{1,2}) (Jan|Feb|Peb|Mar|Apr|May|Mei|Jun|Jul|Aug|Agu|Agt|Ags|Sep|Oct|Okt|Nov|Nop|Dec|Des)[a-z]*\.? (20\d\d)\b|\b(Today|Hari ini|Yesterday|Kemarin)\b/gi;
  const whenOf = (m) => m[4] ? (/today|hari/i.test(m[4]) ? A.today() : A.addDays(A.today(), -1))
    : iso(Number(m[3]), MONTHS[m[2].toLowerCase()] || 8, Number(m[1]));
  /* "410,000.00" maupun "410.000,00": dua angka terakhir sesudah pemisah = sen. */
  const amountOf = (s) => {
    const dec = /[.,](\d\d)$/.exec(s);
    return Number((dec ? s.slice(0, -3) : s).replace(/\D/g, '')) + (dec ? Number(dec[1]) / 100 : 0);
  };
  const history = (bank, rows, skipped) => rows.length
    ? Object.assign(finish({ bank: bank, rows: rows, opening: null, closing: null, to: '' }), { history: true, skipped: skipped || 0 })
    : null;

  /* myBCA, daftar "Cashflow - Spending / Earning":
     "You spent IDR 1,000.00 at Shopping." dengan tanggal di baris judulnya. */
  const BANK_WORDS = [[/shopping|belanja/i, 'belanja'], [/food|dining|makan/i, 'makan'], [/transportation|transportasi/i, 'transportasi'],
    [/admin fee|biaya adm/i, 'biaya'], [/transfer/i, 'transfer_keluar'], [/bills?|utilit|tagihan/i, 'tagihan'], [/entertainment|hiburan/i, 'hiburan'], [/health|kesehatan/i, 'kesehatan'], [/education|pendidikan/i, 'pendidikan']];
  M.parseCashflow = function (text) {
    const flat = String(text || '').replace(/\s+/g, ' ');
    const SENTENCE = /\b(?:You|Anda|Kamu) ?(spent|received|earned|got|membelanjakan|mengeluarkan|menerima) (?:IDR|Rp\.?) ?(\d[\d.,]*\d) ?(?:(?:at|from|on|for|di|dari|untuk) )?(.*?)(?:\.(?= |$)|(?= ?Cashflow)|(?= (?:You|Anda|Kamu) )|$)/gi;
    const found = Array.from(flat.matchAll(SENTENCE));
    if (!found.length) return null;
    const dates = Array.from(flat.matchAll(WHEN)).filter((d) => !found.some((f) => d.index >= f.index && d.index < f.index + f[0].length));
    if (!dates.length) return null;
    const rows = found.map((f, i) => {
      /* Jumlahnya sama: berpasangan menurut urutan, juga bila OCR membaca per kolom. */
      const date = dates.length === found.length ? dates[i] : dates.filter((d) => d.index < f.index).pop() || dates[0];
      const dir = /spent|membelanjakan|mengeluarkan/i.test(f[1]) ? 'out' : 'in';
      const place = f[3].replace(WHEN, ' ').replace(/ category$/i, '').trim();
      const word = dir === 'out' ? BANK_WORDS.find((w) => w[0].test(place)) : /salary|payroll|gaji/i.test(place) ? [null, 'gaji'] : null;
      return { date: whenOf(date), amount: amountOf(f[2]), dir: dir, desc: mask(place).slice(0, 120), hint: word ? word[1] : '' };
    }).filter((r) => r.amount > 0);
    return history('bca', rows);
  };

  /* Livin' by Mandiri, daftar riwayat: tanggal sebagai judul kelompok, lalu
     "Judul  - IDR 9.000" (sen kecil di atas) dan baris keterangannya. */
  M.parseLivin = function (text) {
    const AMOUNT = /^(.*?)(?:^|\s)([^\sA-Za-z]{0,2}|[4t])\s?IDR\s?(\d{1,3}(?:\.\d{3})*)(?:[,.\s]{0,2}(\d\d))?[^\dA-Za-z]{0,4}$/;
    const lines = String(text || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const onlyDate = (s) => { const m = new RegExp('^(?:' + WHEN.source + ')$', 'i').exec(s); return m ? whenOf(m) : ''; };
    const entries = [];
    let date = '';
    let current = null;
    let bare = 0;
    for (const line of lines) {
      const day = onlyDate(line);
      if (day) { date = day; current = null; bare = 0; continue; }
      const m = AMOUNT.exec(line);
      if (!m) { if (current) current.desc.push(line); bare = 0; continue; }
      /* Ikon di depan judul sering terbaca sebagai tanda baca. */
      let title = m[1].replace(/^(?:\S{0,2}[^A-Za-z0-9\s]\S?\s+|[^A-Za-z0-9]+)/, '').trim();
      if (!title) {
        /* Nominal berderet tanpa judul: OCR membaca per kolom, pasangannya tidak bisa dipastikan. */
        if (++bare > 1) return null;
        if (current && current.desc.length > 1) title = current.desc.pop();
      } else bare = 0;
      if (/saldo|balance/i.test(title)) { current = null; continue; }
      current = { date: date, amount: Number(m[3].replace(/\./g, '')) + (m[4] ? Number(m[4]) / 100 : 0), sign: m[2], title: title, desc: [] };
      entries.push(current);
    }
    /* Tanggal abu-abu bisa tidak terbaca: barisnya tetap ditampilkan, tanggalnya diisi sendiri. */
    const rows = entries.filter((e) => e.amount > 0).map((e) => {
      const desc = [e.title].concat(e.desc).filter(Boolean).join(' ');
      /* "+" hijau kadang terbaca "4" atau "t"; tanpa tanda dilihat dari keterangannya. */
      const dir = /[+4t]/.test(e.sign) ? 'in' : /[-–—−~]/.test(e.sign) ? 'out' : /\bdari\b/i.test(desc) ? 'in' : 'out';
      return { date: e.date, amount: e.amount, dir: dir, desc: mask(desc).slice(0, 120), hint: dir === 'out' && /biaya adm/i.test(desc) ? 'biaya' : '' };
    });
    return history('mandiri', rows, rows.filter((r) => !r.date).length);
  };

  M.parseShot = (text) => M.parseCashflow(text) || M.parseMandiri(text) || M.parseLivin(text);

  /* Baris keterangan PDF Mandiri menempel pada tanggal terdekat (rata tengah). */
  M.pdfLines = function (pages) {
    return pages.map((items) => {
      const lines = [];
      items.slice().sort((a, b) => b.y - a.y || a.x - b.x).forEach((i) => {
        const last = lines[lines.length - 1];
        if (last && Math.abs(last.y - i.y) <= 3) last.items.push(i);
        else lines.push({ y: i.y, items: [i] });
      });
      return lines.map((l) => l.items.sort((a, b) => a.x - b.x).map((i) => i.s).join(' ')).join('\n');
    }).join('\n');
  };

  M.parsePages = function (pages) {
    const all = pages.flat().map((i) => i.s).join(' ');
    if (/REKENING\s+(TAHAPAN|GIRO|TAHAPAN XPRESI)|MUTASI DB/i.test(all)) return M.parseBca(pages);
    return M.parseMandiri(M.pdfLines(pages));
  };

  /* ---------- Membaca file ---------- */
  async function pdfDoc(file) {
    const lib = await import('./pdfjs.js');
    lib.GlobalWorkerOptions.workerSrc = 'pdfjs-worker.js';
    const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
    let doc;
    try {
      doc = await task.promise;
    } catch (e) {
      throw new A.ApiError(e && e.name === 'PasswordException' ? 'statement_locked' : 'statement_unreadable');
    }
    return { doc: doc, done: () => task.destroy().catch(() => {}) };
  }
  async function pageItems(doc, max) {
    const pages = [];
    for (let n = 1; n <= Math.min(doc.numPages, max); n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      pages.push(content.items.filter((i) => i.str.trim()).map((i) => ({ x: i.transform[4], y: i.transform[5], s: i.str })));
    }
    return pages;
  }
  async function readPdf(file) {
    const pdf = await pdfDoc(file);
    try { return M.parsePages(await pageItems(pdf.doc, 40)); } finally { await pdf.done(); }
  }

  /* Untuk "Catat dari foto": PDF berteks dibaca di perangkat; PDF hasil scan
     (tanpa teks) digambar menjadi satu gambar dari maksimal tiga halaman. */
  M.forScan = async function (file) {
    const pdf = await pdfDoc(file);
    try {
      const text = M.pdfLines(await pageItems(pdf.doc, 6)).trim();
      if (text.replace(/\s/g, '').length >= 30) return { text: text.slice(0, 8000) };
      const sheets = [];
      for (let n = 1; n <= Math.min(pdf.doc.numPages, 3); n++) {
        const page = await pdf.doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(3, 1400 / base.width) });
        const canvas = A.el('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        await page.render({ canvas: canvas, canvasContext: canvas.getContext('2d'), viewport: viewport }).promise;
        sheets.push(canvas);
      }
      const all = A.el('canvas');
      all.width = Math.max(...sheets.map((c) => c.width));
      all.height = A.sum(sheets, (c) => c.height);
      let y = 0;
      sheets.forEach((c) => { all.getContext('2d').drawImage(c, 0, y); y += c.height; });
      const blob = await new Promise((resolve) => all.toBlob(resolve, 'image/jpeg', 0.9));
      return { image: new File([blob], 'halaman.jpg', { type: 'image/jpeg' }) };
    } finally {
      await pdf.done();
    }
  };

  async function readImage(file) {
    const data = await A.attachments.shrink(file, 3000, 2600000);
    const result = await A.api('scan', { image: data, mime: 'image/jpeg' }, null, 90000);
    const parsed = M.parseShot(result.text);
    if (parsed && parsed.rows.length) return parsed;
    const err = new A.ApiError('statement_unreadable');
    err.read = mask(String(result.text || '').replace(/\n/g, '\u0001')).replace(/\u0001 ?/g, '\n').slice(0, 4000);
    throw err;
  }

  /* ---------- Menyusun usulan catatan ---------- */
  const daysApart = (a, b) => Math.abs((Date.parse(a) - Date.parse(b)) / 86400000);
  function recorded(row, account, used) {
    if (!row.date) return false;
    const hit = A.store.data.transactions.find((x) => !used.has(x.id) && daysApart(x.date, row.date) <= 1 &&
      (row.dir === 'out'
        ? x.account === account && x.type !== 'pemasukan' && (Math.abs(x.amount - row.amount) < 0.005 || Math.abs(x.amount + (x.fee || 0) - row.amount) < 0.005)
        : (x.type === 'pemasukan' && x.account === account && Math.abs(x.amount - (x.fee || 0) - row.amount) < 0.005) ||
          (x.type === 'pindah' && x.toAccount === account && Math.abs((x.toAmount || x.amount) - row.amount) < 0.005)));
    if (hit) used.add(hit.id);
    return !!hit;
  }
  const guess = (row) => {
    if (row.hint) return row.hint;
    if (row.dir === 'in') return /payroll|gaji|salary/i.test(row.desc) ? 'gaji' : 'lainnya';
    if (/biaya adm|administrasi|admin fee|pajak|bunga/i.test(row.desc)) return 'tagihan';
    return 'lainnya';
  };

  M.open = function (accountId) {
    const t = A.t;
    const S = A.store;
    const accounts = A.accountList(S.data.settings).filter((a) => a.active && A.isMoneyAccount(a.id) && A.currencyOf(a) === 'IDR');
    if (!accounts.length) return A.ui.toast(t('stm.noAccount'), 'info');
    let chosen = accounts.some((a) => a.id === accountId) ? accountId : '';
    let result = null;
    let sheet = null;
    const body = el('div', { class: 'stm' });
    const foot = el('div', { class: 'stm-foot' });
    const sources = A.ui.sources((files) => read(files), true);
    sources.inputs[sources.inputs.length - 1].classList.add('stm-file');

    /* Garis bawah lembar hanya tampil bila ada tombol di dalamnya. */
    const setFoot = (...nodes) => {
      foot.replaceChildren(...nodes);
      if (foot.parentElement) foot.parentElement.hidden = !nodes.length;
    };

    function pick(error, read) {
      setFoot();
      /* filter: replaceChildren akan mencetak "null" untuk bagian yang kosong. */
      body.replaceChildren(...[
        el('p', { class: 'sheet-lead' }, t('stm.lead')),
        el('p', { class: 'field-hint' }, t('stm.privacy')),
        error ? el('p', { class: 'notice warn', role: 'alert' }, error) : null,
        read ? el('details', { class: 'stm-read' }, el('summary', null, t('stm.read')), el('pre', null, read)) : null,
        sources.row(), ...sources.inputs
      ].filter(Boolean));
    }

    async function read(files) {
      setFoot();
      const shown = files.find((f) => /^image\//.test(f.type || '')) || files[0];
      const anim = A.scanAnim(shown, ['scan.stage.read', 'scan.stage.kind', 'stm.stage.rows']);
      body.replaceChildren(anim.node);
      try {
        const parts = [];
        for (const file of files) {
          const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
          const part = pdf ? await readPdf(file) : await readImage(file);
          if (!part || !part.rows.length) throw new A.ApiError('statement_unreadable');
          parts.push(part);
        }
        parts.sort((a, b) => a.from.localeCompare(b.from));
        const merged = parts.length === 1 ? parts[0] : finish({
          bank: parts[0].bank, rows: parts.flatMap((p) => p.rows), opening: parts[0].opening, closing: parts[parts.length - 1].closing, to: parts[parts.length - 1].to,
          history: parts.every((p) => p.history), skipped: A.sum(parts, (p) => p.skipped || 0)
        });
        if (!sheet.wrap.isConnected) return anim.stop();
        await anim.finish();
        if (!sheet.wrap.isConnected) return;
        result = merged;
        if (!chosen) {
          const want = merged.bank === 'bca' ? 'mybca' : 'livin';
          chosen = accounts.some((a) => a.id === want) ? want : accounts[0].id;
        }
        mark();
        review();
      } catch (err) {
        anim.stop();
        if (!sheet.wrap.isConnected) return;
        const code = err && err.code;
        pick(code === 'statement_locked' ? t('stm.locked') : !code || code === 'statement_unreadable' ? t('stm.unreadable') : A.errorText(code), err && err.read);
      }
    }

    let setBalance = true;
    function mark() {
      const used = new Set();
      result.rows.forEach((r) => {
        r.dup = recorded(r, chosen, used);
        r.use = !r.dup && !!r.date;
        r.pick = guess(r);
      });
    }
    const canSet = () => {
      const a = A.accountInfo(chosen, S.data.settings);
      return result.closing !== null && !!result.to && result.to <= A.today() && (a.opening === null || result.to >= a.openingDate);
    };

    function rowNode(r) {
      const type = r.dir === 'out' ? 'pengeluaran' : 'pemasukan';
      const select = el('select', { class: 'stm-pick', 'aria-label': t('stm.as') },
        A.categoryList(type, S.data.settings).map((c) => el('option', { value: c.id }, c.name)),
        accounts.filter((a) => a.id !== chosen).map((a) => el('option', { value: 'move:' + a.id }, t(r.dir === 'out' ? 'stm.moveTo' : 'stm.moveFrom', { name: a.short || a.name }))));
      select.value = r.pick;
      select.addEventListener('change', () => { r.pick = select.value; });
      const check = el('input', { type: 'checkbox', class: 'stm-use', checked: r.use, 'aria-label': r.desc });
      check.addEventListener('change', () => { r.use = check.checked; count(); });
      let dateInput = null;
      if (r.undated || !r.date) {
        r.undated = true;
        check.disabled = !r.date;
        dateInput = el('input', { type: 'date', class: 'stm-date', max: A.today(), value: r.date, 'aria-label': t('stm.date') });
        dateInput.addEventListener('change', () => {
          r.date = dateInput.value && dateInput.value <= A.today() ? dateInput.value : '';
          check.disabled = !r.date;
          r.use = check.checked = !!r.date && !recorded(r, chosen, new Set());
          count();
        });
      }
      return el('li', { class: 'stm-row' }, check,
        el('div', { class: 'stm-main' },
          el('div', { class: 'stm-top' }, el('span', null, dateInput ? t('stm.noDate') : A.fmtDate(r.date, { day: 'numeric', month: 'short' }), r.dup ? el('em', { class: 'badge warn' }, t('stm.dup')) : null),
            el('strong', { class: 'stm-amount ' + r.dir }, (r.dir === 'out' ? '−' : '+') + A.fmtMoney(r.amount, 'IDR'))),
          el('p', { class: 'stm-desc' }, r.desc),
          dateInput,
          select));
    }

    let saveButton = null;
    const count = () => {
      const n = result.rows.filter((r) => r.use && r.date).length;
      saveButton.textContent = t('stm.save', { n: n });
      saveButton.disabled = !n && !(setBalance && canSet());
    };

    function review() {
      const account = el('select', { class: 'stm-account' }, accounts.map((a) => el('option', { value: a.id }, a.name)));
      account.value = chosen;
      account.addEventListener('change', () => { chosen = account.value; mark(); review(); });
      const sum = (label, value) => el('div', { class: 'insight' }, el('dt', null, label), el('dd', null, value === null ? '-' : A.fmtMoney(value, 'IDR')));
      saveButton = el('button', { type: 'button', class: 'btn btn-primary btn-block stm-save', onclick: save });
      body.replaceChildren(...[
        A.ui.field(t('stm.account'), account),
        el('dl', { class: 'insights flat' }, result.history ? null : sum(t('stm.opening'), result.opening), sum(t('stm.in'), result.in), sum(t('stm.out'), result.out), result.history ? null : sum(t('stm.closing'), result.closing)),
        el('p', { class: 'notice stm-check ' + (result.ok || result.history ? 'info' : 'warn') }, t(result.history ? 'stm.history' : result.ok ? 'stm.ok' : 'stm.notOk', { n: result.rows.length })),
        result.skipped ? el('p', { class: 'notice warn stm-skipped' }, t('stm.skipped', { n: result.skipped })) : null,
        canSet() ? A.ui.toggle(t('stm.setBalance'), t('stm.setBalanceHint', { date: A.fmtDate(result.to) }), setBalance && result.ok, (v) => { setBalance = v; count(); }) : null,
        el('ul', { class: 'list stm-list' }, result.rows.map(rowNode))
      ].filter(Boolean));
      if (!result.ok) setBalance = false;
      setFoot(saveButton);
      count();
    }

    function save() {
      const now = Date.now();
      const before = new Date(now - 1000).toISOString();
      const ops = result.rows.filter((r) => r.use && r.date).map((r) => {
        const move = r.pick.indexOf('move:') === 0 ? r.pick.slice(5) : '';
        return {
          type: 'txAdd', tx: {
            id: A.uid(), date: r.date, time: '', type: move ? 'pindah' : r.dir === 'out' ? 'pengeluaran' : 'pemasukan', amount: r.amount, fee: 0,
            category: move ? 'antar_rekening' : r.pick, note: r.desc, source: 'mutasi', merchant: '', review: false, currency: 'IDR', createdAt: before,
            account: move && r.dir === 'in' ? move : chosen, toAccount: move ? (r.dir === 'in' ? chosen : move) : ''
          }
        };
      });
      const n = ops.length;
      if (setBalance && canSet()) {
        ops.push({ type: 'settings', patch: { account: { id: chosen, active: true, opening: result.closing, openingDate: result.to, openingAt: new Date(now).toISOString(), adjustNote: t('stm.adjustNote') } } });
      }
      sheet.close();
      A.ui.saveFeedback(S.enqueueMany(ops), t('stm.saved', { n: n }));
      A.refresh();
    }

    sheet = A.ui.sheet({ title: t('stm.title'), className: 'sheet-form sheet-stm', body: [body], footer: [foot] });
    pick();
  };
})();
