/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : excel.js
 * Fungsi : Membuat file Excel (.xlsx) langsung di HP, tanpa server
 *          tambahan dan tanpa library luar. File ekspor juga membawa
 *          cadangan lengkap untuk "Impor data", dan dibaca lagi di sini.
 * ===================================================================== */
(function () {
  'use strict';
  const A = window.Arus;
  const X = (A.excel = {});
  const encoder = new TextEncoder();

  /* ---------- ZIP tanpa kompresi ---------- */
  const CRC = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function record(fields) {
    const size = fields.reduce((s, f) => s + f[0], 0);
    const out = new Uint8Array(size);
    const view = new DataView(out.buffer);
    let at = 0;
    for (const [width, value] of fields) {
      if (width === 2) view.setUint16(at, value, true);
      else view.setUint32(at, value, true);
      at += width;
    }
    return out;
  }
  function zip(files) {
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const parts = [];
    const directory = [];
    let offset = 0;
    for (const file of files) {
      const name = encoder.encode(file.name);
      const data = encoder.encode(file.text);
      const crc = crc32(data);
      const local = record([[4, 0x04034b50], [2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc], [4, data.length], [4, data.length], [2, name.length], [2, 0]]);
      directory.push(record([[4, 0x02014b50], [2, 20], [2, 20], [2, 0x0800], [2, 0], [2, time], [2, date], [4, crc], [4, data.length], [4, data.length], [2, name.length], [2, 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]), name);
      parts.push(local, name, data);
      offset += local.length + name.length + data.length;
    }
    const dirSize = directory.reduce((s, p) => s + p.length, 0);
    const end = record([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dirSize], [4, offset], [2, 0]]);
    const all = parts.concat(directory, [end]);
    const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
    let at = 0;
    for (const p of all) { out.set(p, at); at += p.length; }
    return out;
  }

  /* ---------- Lembar kerja ---------- */
  const esc = (s) => String(s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(^|[^\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '$1')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const columnName = (i) => (i >= 26 ? columnName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
  const serial = (iso) => (Date.parse(iso + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000;

  /* Indeks gaya: 1 judul kolom, 2 rupiah, 3 tanggal, 4 persen, 5 rupiah dengan
     sen, lalu dua gaya (bulat dan sen) untuk tiap mata uang lain. */
  const STYLE = { date: 3, pct: 4 };
  const moneyStyle = (currencies, currency, cents) => {
    if (currency === 'IDR') return cents ? 5 : 2;
    return 6 + currencies.indexOf(currency) * 2 + (cents ? 1 : 0);
  };

  function cell(ref, value, type, currencies, currency) {
    if (value === '' || value === null || value === undefined) return '';
    if (type === 'date' && A.isDate(value)) return '<c r="' + ref + '" s="3"><v>' + serial(value) + '</v></c>';
    if (typeof value === 'number' && isFinite(value)) {
      const style = type === 'money' ? moneyStyle(currencies, currency, A.hasCents(value)) : STYLE[type];
      return '<c r="' + ref + '"' + (style ? ' s="' + style + '"' : '') + '><v>' + value + '</v></c>';
    }
    return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(value) + '</t></is></c>';
  }

  /* Sel bisa berupa nilai biasa atau { value, type, currency }. */
  const isRich = (v) => !!v && typeof v === 'object';
  const money = (value, currency) => ({ value: value, type: 'money', currency: currency || 'IDR' });

  function worksheet(sheet, currencies) {
    const header = '<row r="1">' + sheet.columns.map((c, i) => '<c r="' + columnName(i) + '1" t="inlineStr" s="1"><is><t>' + esc(c.title) + '</t></is></c>').join('') + '</row>';
    const rows = sheet.rows.map((row, r) => '<row r="' + (r + 2) + '">' + row.map((value, i) => {
      const rich = isRich(value);
      return cell(columnName(i) + (r + 2), rich ? value.value : value, rich ? value.type : sheet.columns[i].type, currencies, rich ? value.currency : '');
    }).join('') + '</row>').join('');
    const cols = '<cols>' + sheet.columns.map((c, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (c.width || 16) + '" customWidth="1"/>').join('') + '</cols>';
    const filter = sheet.filter && sheet.rows.length ? '<autoFilter ref="A1:' + columnName(sheet.columns.length - 1) + (sheet.rows.length + 1) + '"/>' : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/>' + cols + '<sheetData>' + header + rows + '</sheetData>' + filter + '</worksheet>';
  }

  function styles(currencies) {
    const format = (code, cents) => {
      const shape = '#,##0' + (cents ? '.00' : '');
      return '&quot;' + code + '&quot; ' + shape + ';\\-&quot;' + code + '&quot; ' + shape;
    };
    const formats = [[164, format('IDR', false)], [165, 'dd/mm/yyyy'], [166, format('IDR', true)]];
    currencies.forEach((code, i) => formats.push([167 + i * 2, format(code, false)], [168 + i * 2, format(code, true)]));
    const xf = (id) => '<xf numFmtId="' + id + '" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>';
    const cells = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>',
      xf(164), xf(165), xf(9), xf(166)].concat(formats.slice(3).map((f) => xf(f[0])));
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<numFmts count="' + formats.length + '">' + formats.map((f) => '<numFmt numFmtId="' + f[0] + '" formatCode="' + f[1] + '"/>').join('') + '</numFmts>' +
      '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2B2F4A"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="' + cells.length + '">' + cells.join('') + '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }

  /* ---------- Cadangan di dalam file ----------
     Disimpan sebagai bagian XML tersendiri (tidak tampil di lembar mana pun),
     yang tetap ikut bila file disimpan ulang dengan Excel. */
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const REL_TYPE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  function toBase64(bytes) {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  }
  const backupParts = (backup) => [
    { name: 'customXml/item1.xml', text: XML + '<aroesBackup xmlns="urn:aroes:backup" version="1">' + toBase64(encoder.encode(JSON.stringify(backup))) + '</aroesBackup>' },
    { name: 'customXml/itemProps1.xml', text: XML + '<ds:datastoreItem ds:itemID="{6A0F3B1E-8C5D-4E2A-9B47-1D2E5F7A9C31}" xmlns:ds="http://schemas.openxmlformats.org/officeDocument/2006/customXml"><ds:schemaRefs><ds:schemaRef ds:uri="urn:aroes:backup"/></ds:schemaRefs></ds:datastoreItem>' },
    { name: 'customXml/_rels/item1.xml.rels', text: XML + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + REL_TYPE + 'customXmlProps" Target="itemProps1.xml"/></Relationships>' }
  ];

  X.workbook = function (sheets, backup) {
    const used = new Set();
    sheets.forEach((s) => s.rows.forEach((row) => row.forEach((v) => { if (isRich(v) && v.type === 'money') used.add(v.currency); })));
    used.delete('IDR');
    const currencies = Array.from(used).filter(A.isCurrency);
    const files = [
      {
        name: '[Content_Types].xml',
        text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') +
          (backup ? '<Override PartName="/customXml/itemProps1.xml" ContentType="application/vnd.openxmlformats-officedocument.customXmlProperties+xml"/>' : '') + '</Types>'
      },
      {
        name: '_rels/.rels',
        text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
      },
      {
        name: 'xl/workbook.xml',
        text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
          sheets.map((s, i) => '<sheet name="' + esc(s.name.slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
          sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') +
          '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + REL_TYPE + 'styles" Target="styles.xml"/>' +
          (backup ? '<Relationship Id="rId' + (sheets.length + 2) + '" Type="' + REL_TYPE + 'customXml" Target="../customXml/item1.xml"/>' : '') + '</Relationships>'
      },
      { name: 'xl/styles.xml', text: styles(currencies) }
    ];
    sheets.forEach((s, i) => files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', text: worksheet(s, currencies) }));
    if (backup) files.push(...backupParts(backup));
    return zip(files);
  };

  /* ---------- Isi laporan ----------
     Angka tiap mata uang tidak pernah dijumlahkan campur; gabungannya hanya
     satu baris perkiraan yang diberi label. */
  X.report = function (data, backup) {
    const t = A.t;
    const I = A.insights;
    const settings = data.settings;
    const cat = (id, type) => A.categoryInfo(id, type, settings).name;
    const col = (title, width, type) => ({ title: title, width: width, type: type });
    const txs = I.sortRecent(data.transactions).reverse();
    const range = { start: '0000-01-01', end: '9999-12-31' };
    const main = A.isCurrency(settings.currency) ? settings.currency : A.BASE;
    const codes = [main].concat(A.CODES.filter((c) => c !== main && txs.some((x) => A.currencyOf(x) === c)));
    const totals = codes.map((c) => ({ code: c, sum: I.summarize(I.inCurrency(txs, c), range) }));
    const effect = (x) => A.cents(I.incomeOf(x) - I.expenseOf(x));
    const account = (id) => (id ? A.accountInfo(id, settings).name : '');

    const transactions = {
      name: t('xl.sheetTx'), filter: true,
      columns: [col(t('xl.date'), 13, 'date'), col(t('xl.time'), 8), col(t('xl.recorded'), 18), col(t('xl.type'), 14), col(t('xl.category'), 20),
        col(t('xl.account'), 18), col(t('xl.toAccount'), 18), col(t('xl.currency'), 11), col(t('xl.amount'), 18),
        col(t('xl.fee'), 18), col(t('xl.effect'), 20), col(t('xl.received'), 18), col(t('xl.note'), 32), col(t('xl.merchant'), 24), col(t('xl.source'), 14), col(t('xl.review'), 11),
        col(t('xl.proof'), 60), col(t('xl.reminder'), 30)],
      rows: txs.map((x) => {
        const code = A.currencyOf(x);
        return [x.date, A.txTime(x), A.recordedAt(x), t('type.' + x.type), cat(x.category, x.type), account(x.account), account(x.toAccount), code,
          money(x.amount, code), money(x.fee || 0, code), money(effect(x), code), x.toAmount ? money(x.toAmount, I.receivedCurrency(x)) : '',
          x.note || '', x.merchant || '', x.source || '', x.review ? t('xl.yes') : '',
          (x.attachments || []).map((f) => 'https://drive.google.com/file/d/' + f.id + '/view').join(' '),
          x.reminderId ? (data.reminders.find((r) => r.id === x.reminderId) || {}).title || '' : ''];
      })
    };

    /* Talangan teman ditampilkan bila pernah dipakai, tetapi tidak ikut total. */
    const funds = A.accountList(settings).filter((a) => a.active || txs.some((x) => I.involves(x, a.id)));
    const balances = funds.filter((a) => A.isMoneyAccount(a.id)).map((a) => ({
      a: a, code: a.currency,
      flow: I.accountFlow(txs.filter((x) => I.afterOpening(x, a)), a.id, range),
      balance: I.balanceOf(txs, a)
    }));
    /* Talangan punya satu baris per mata uang. */
    const talangan = funds.find((a) => !A.isMoneyAccount(a.id));
    if (talangan) {
      I.owed(txs, talangan).forEach((x) => {
        const own = Object.assign({}, talangan, { opening: x.currency === A.BASE ? talangan.opening : null });
        const list = I.inCurrency(txs, x.currency);
        balances.push({ a: own, code: x.currency, flow: I.accountFlow(list.filter((tx) => I.afterOpening(tx, own)), own.id, range), balance: x.balance });
      });
    }
    const counted = balances.filter((b) => b.a.active && A.isMoneyAccount(b.a.id));
    const perCurrency = I.balances(txs, counted.map((b) => b.a));
    const fundRows = balances.map((b) => [b.a.name, b.a.number || '', b.code, b.a.opening === null ? '' : money(b.a.opening, b.code), b.a.openingDate,
      money(b.flow.income, b.code), money(b.flow.expense, b.code), money(b.flow.transferIn, b.code), money(b.flow.transferOut, b.code),
      money(b.balance, b.code), b.a.active ? t('xl.yes') : '', b.a.kind ? t('kind.' + b.a.kind) : ''].concat(
      I.isCredit(b.a) && typeof b.a.limit === 'number' ? [money(I.credit(txs, b.a).limit, b.code), money(I.credit(txs, b.a).remaining, b.code)] : ['', '']));
    const totalRow = (label, code, value) => [label, '', code, '', '', '', '', '', '', money(value, code), '', '', '', ''];
    perCurrency.forEach((x) => fundRows.push(totalRow(t('xl.totalOf', { code: x.currency }), x.currency, x.balance)));
    I.credits(txs, counted.map((b) => b.a)).forEach((x) => fundRows.push(totalRow(t('xl.owedTotal', { code: x.currency }), x.currency, -x.used || 0)));
    if (perCurrency.some((x) => x.currency !== main)) {
      const estimate = A.estimate(perCurrency.map((x) => ({ currency: x.currency, amount: x.balance })), main);
      if (!estimate.missing.length) fundRows.push(totalRow(t('xl.estimateTotal'), main, estimate.value));
      perCurrency.filter((x) => x.currency !== A.BASE && A.rateOf(x.currency)).forEach((x) => {
        fundRows.push(totalRow(t('xl.rate', { code: x.currency }), A.BASE, A.cents(A.rateOf(x.currency))));
      });
    }
    const fundSheet = {
      name: t('xl.sheetFunds'),
      columns: [col(t('xl.account'), 30), col(t('xl.number'), 22), col(t('xl.currency'), 11), col(t('xl.opening'), 18), col(t('xl.openingDate'), 15, 'date'), col(t('xl.incomeCol'), 18),
        col(t('xl.expenseCol'), 18), col(t('xl.transferIn'), 18), col(t('xl.transferOut'), 18), col(t('xl.balance'), 20), col(t('xl.active'), 10), col(t('xl.kind'), 20), col(t('xl.limit'), 18), col(t('xl.remaining'), 18)],
      rows: fundRows
    };

    const owned = data.assets || [];
    const assetSheet = {
      name: t('xl.sheetAssets'),
      columns: [col(t('xl.kind'), 16), col(t('asset.symbol'), 16), col(t('asset.name'), 28), col(t('xl.qty'), 18), col(t('xl.currency'), 11),
        col(t('xl.avgPrice'), 20), col(t('xl.lastPrice'), 20), col(t('xl.priceSource'), 16), col(t('xl.value'), 20), col(t('xl.note'), 32)],
      /* Jumlah dan harga ditulis utuh: kripto bisa punya banyak desimal. */
      rows: owned.map((a) => {
        const v = A.assets.value(a);
        return [A.assetKindName(a.kind), a.symbol || '', a.name || '', A.assets.fmtNumber(a.qty), v.currency,
          a.avgPrice ? A.assets.fmtPrice(a.avgPrice, a.currency) : '', v.source === 'none' ? '' : A.assets.fmtPrice(v.price, v.currency),
          t('xl.source.' + v.source), v.source === 'none' ? '' : money(v.value, v.currency), a.note || ''];
      })
    };

    /* Riwayat harian aset, seperti yang terakhir dimuat dari spreadsheet. */
    const assetHistorySheet = {
      name: t('xl.sheetAssetHistory'), filter: true,
      columns: [col(t('xl.date'), 13, 'date'), col(t('xl.kind'), 16), col(t('asset.symbol'), 16), col(t('asset.name'), 28), col(t('xl.qty'), 18), col(t('xl.currency'), 11),
        col(t('xl.price'), 20), col(t('xl.priceSource'), 18), col(t('xl.value'), 20), col(t('xl.paid'), 20)],
      rows: [].concat(...(A.assetHistory ? A.assetHistory.days() : []).map((d) => d.items.map((x) => [d.date, A.assetKindName(x[1]), x[2], x[3], A.assets.fmtNumber(x[4]), x[6],
        A.assets.fmtPrice(x[5], x[6]), t('xl.source.' + x[8]), money(A.cents(x[4] * x[5]), x[6]), x[7] === null || x[7] === undefined ? '' : money(x[7], x[6])])))
    };

    const first = txs.length ? txs[0].date : '';
    const last = txs.length ? txs[txs.length - 1].date : '';
    const perTotal = (label, key) => [label].concat(totals.map((x) => money(x.sum[key], x.code)));
    const summary = {
      name: t('xl.sheetSummary'),
      columns: [col(t('xl.metric'), 36)].concat(codes.map((c) => col(codes.length > 1 ? c : t('xl.value'), 28))),
      rows: [
        perTotal(t('xl.income'), 'income'),
        perTotal(t('xl.expense'), 'expense'),
        perTotal(t('xl.fees'), 'fees'),
        perTotal(t('xl.net'), 'net'),
        [t('xl.count'), txs.length],
        [t('xl.period'), first ? A.fmtDate(first) + ' - ' + A.fmtDate(last) : ''],
        [t('xl.exported'), A.fmtDate(A.today()) + ' ' + A.timeNow()]
      ]
    };

    const byCategory = {
      name: t('xl.sheetCategory'),
      columns: [col(t('xl.category'), 24), col(t('xl.currency'), 11), col(t('xl.expenseCol'), 18), col(t('xl.share'), 10, 'pct')],
      rows: [].concat(...totals.map((x) => x.sum.categories.map((c) => [cat(c.id, 'pengeluaran'), x.code, money(c.amount, x.code), c.share])))
    };

    const months = new Map();
    for (const x of txs) {
      const key = x.date.slice(0, 7) + A.currencyOf(x);
      const m = months.get(key) || { month: x.date.slice(0, 7), code: A.currencyOf(x), income: 0, expense: 0 };
      m.income = A.cents(m.income + I.incomeOf(x));
      m.expense = A.cents(m.expense + I.expenseOf(x));
      months.set(key, m);
    }
    const byMonth = {
      name: t('xl.sheetMonth'),
      columns: [col(t('xl.month'), 20), col(t('xl.currency'), 11), col(t('xl.incomeCol'), 18), col(t('xl.expenseCol'), 18), col(t('xl.netCol'), 18)],
      rows: Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month) || codes.indexOf(a.code) - codes.indexOf(b.code))
        .map((m) => [A.fmtDate(m.month + '-01', { month: 'long', year: 'numeric' }), m.code, money(m.income, m.code), money(m.expense, m.code), money(A.cents(m.income - m.expense), m.code)])
    };

    const repeat = (r) => (r.repeatEvery ? A.repeatLabel(r) + (r.autoNext ? ', ' + t('rem.fixedShort') : '') : '');
    const debit = (r) => {
      if (!r.autoDebit) return '';
      const name = A.accountInfo(r.debitAccount, data.settings).name;
      const held = window.ArusReminder.holdOf(r);
      return held ? name + ' (' + t('ad.held') + ': ' + t('ad.inbox.' + held.reason) + ')' : name;
    };
    const timeOf = (r) => {
      const R = window.ArusReminder;
      if (R.isAllDay(r)) return t('rem.end.allday');
      const from = R.timeOf(r, R.hourTime((data.settings.notify || {}).hour || 8));
      return A.fmtClock(from) + ' – ' + A.fmtClock(R.addMinutes(from, R.minutesOf(r)));
    };
    const reminders = {
      name: t('xl.sheetReminders'), filter: true,
      columns: [col(t('xl.title'), 30), col(t('xl.due'), 13, 'date'), col(t('xl.category'), 18), col(t('xl.estimate'), 18), col(t('xl.repeat'), 18), col(t('xl.autodebit'), 30),
        col(t('xl.notify'), 44), col(t('xl.location'), 28), col(t('xl.link'), 32), col(t('xl.phone'), 18), col(t('xl.note'), 32), col(t('xl.status'), 16), col(t('xl.proof'), 60), col(t('xl.time'), 22), col(t('rem.fieldScope'), 16)],
      rows: data.reminders.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((r) => [
        r.title, r.dueDate, cat(r.category, 'pengeluaran'), money(r.estCost || 0, A.currencyOf(r)), repeat(r), debit(r),
        (r.offsets || []).concat(0).map((o) => window.ArusReminder.offsetLabel(o, A.lang)).join(', ') + ' (' + A.fmtClock(window.ArusReminder.timeOf(r, window.ArusReminder.hourTime((data.settings.notify || {}).hour || 8))) + ')',
        r.location || '', r.link || '', r.phone || '', r.note || '',
        t('rem.status.' + window.ArusReminder.statusOf(r)),
        (r.attachments || []).map((f) => 'https://drive.google.com/file/d/' + f.id + '/view').join(' '), timeOf(r), t('rem.scope.' + (window.ArusReminder.scopeOf(r) || 'lain'))])
    };
    const reminderLog = {
      name: t('xl.sheetReminderLog'), filter: true,
      columns: [col(t('xl.title'), 30), col(t('xl.doneDate'), 15, 'date'), col(t('xl.due'), 13, 'date'), col(t('xl.cost'), 18), col(t('xl.fee'), 14), col(t('xl.note'), 32), col(t('xl.status'), 16), col(t('xl.estimate'), 18)],
      rows: data.reminderLog.slice().sort((a, b) => a.doneDate.localeCompare(b.doneDate)).map((r) => [r.title, r.doneDate, r.dueDate, money(r.cost || 0, A.currencyOf(r)), money(r.fee || 0, A.currencyOf(r)), r.note || '', t('rem.status.' + (r.action === 'batal' ? 'batal' : 'selesai')), r.estCost ? money(r.estCost, A.currencyOf(r)) : ''])
    };
    return X.workbook([transactions, fundSheet, summary, byCategory, byMonth, reminders, reminderLog, assetSheet, assetHistorySheet], backup);
  };

  /* ---------- Ekspor ---------- */
  /* Cadangan diambil dari server. Bila tidak bisa, Excel tetap dibuat tanpa
     cadangan dan alasannya diberitahukan. */
  async function fetchBackup() {
    const S = A.store;
    if (!S.config) return { why: 'export.noBackup' };
    await S.sync();
    if (A.serverTooOld(S.data.version, A.SERVER_IMPORT)) return { why: 'export.oldServer' };
    try {
      const res = await A.api('backup', {}, null, 120000);
      return { backup: res.backup, why: '' };
    } catch (e) {
      return { why: e.code === 'unknown_action' ? 'export.oldServer' : 'export.noBackup' };
    }
  }

  function download(file) {
    const url = URL.createObjectURL(file);
    const link = A.el('a', { href: url, download: file.name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  /* iPhone hanya membuka lembar Bagikan langsung dari ketukan. Bila menunggu
     server terlalu lama, ketukan kedua diminta di sini. */
  function readySheet(file, note) {
    let sheet = null;
    const share = A.el('button', {
      type: 'button', class: 'btn btn-primary btn-block export-share',
      onclick: async () => {
        try {
          await navigator.share({ files: [file] });
        } catch (e) {
          if (e && e.name === 'AbortError') return;
          download(file);
        }
        sheet.close();
      }
    }, A.icon('download'), A.t('export.share'));
    sheet = A.ui.sheet({
      title: A.t('export.readyTitle'), className: 'sheet-export',
      body: [A.el('p', { class: 'row-hint' }, file.name), note ? A.el('p', { class: 'notice info' }, note) : null],
      footer: share
    });
  }

  let exporting = false;
  /* Di iPhone membuka lembar Bagikan (Simpan ke File, Mail, Excel). */
  X.export = async function () {
    if (exporting) return;
    exporting = true;
    const toast = A.ui.toast(A.t('export.preparing'), 'loading');
    try {
      const got = await fetchBackup();
      const bytes = X.report(A.store.data, got.backup);
      const name = 'AROES-' + A.today() + '.xlsx';
      const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const file = new File([bytes], name, { type: type });
      const note = got.why ? A.t(got.why) : '';
      const finish = (message) => (note || message ? toast.update(note || message, note ? 'info' : 'success', note ? 9000 : 0) : toast.dismiss());
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return finish('');
        } catch (e) {
          if (e && e.name === 'AbortError') return toast.dismiss();
          if (e && e.name === 'NotAllowedError') {
            toast.dismiss();
            return readySheet(file, note);
          }
        }
      }
      download(file);
      finish(A.t('export.done'));
    } catch (e) {
      console.error(e);
      toast.update(A.t('export.failed'), 'error');
    } finally {
      exporting = false;
    }
  };

  /* ---------- Membaca cadangan dari file hasil ekspor ---------- */
  const IMPORT_MAX = 30 * 1024 * 1024;
  const failure = (code) => new A.ApiError(code);
  const text = (bytes) => new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(bytes);

  /* Daftar isi ZIP, dibaca dari bagian akhir file. */
  function entries(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let i = bytes.length - 22; i >= 0 && i >= bytes.length - 22 - 65535; i--) {
      if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw failure('imp_not_xlsx');
    const out = [];
    let at = view.getUint32(end + 16, true);
    for (let n = view.getUint16(end + 10, true); n > 0; n--) {
      if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw failure('imp_broken');
      const length = view.getUint16(at + 28, true);
      out.push({ name: text(bytes.subarray(at + 46, at + 46 + length)), method: view.getUint16(at + 10, true), size: view.getUint32(at + 20, true), local: view.getUint32(at + 42, true) });
      at += 46 + length + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return out;
  }

  /* File yang disimpan ulang oleh Excel dikompresi (deflate). */
  async function content(bytes, entry) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const at = entry.local;
    if (at + 30 > bytes.length || view.getUint32(at, true) !== 0x04034b50) throw failure('imp_broken');
    const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
    const data = bytes.subarray(start, start + entry.size);
    if (data.length !== entry.size) throw failure('imp_broken');
    if (entry.method === 0) return data;
    if (entry.method !== 8) throw failure('imp_broken');
    try {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(stream).arrayBuffer());
    } catch (e) {
      throw failure('imp_broken');
    }
  }

  X.readBackup = async function (file) {
    if (file.size > IMPORT_MAX) throw failure('imp_too_big');
    const bytes = new Uint8Array(await file.arrayBuffer());
    const list = entries(bytes);
    if (!list.some((e) => e.name === 'xl/workbook.xml')) throw failure('imp_not_xlsx');
    for (const entry of list) {
      if (!/^customXml\/item\d*\.xml$/.test(entry.name)) continue;
      const found = /<(?:[\w.-]+:)?aroesBackup\b[^>]*>([A-Za-z0-9+/=\s]*)</.exec(text(await content(bytes, entry)));
      if (!found) continue;
      let backup = null;
      try {
        const binary = atob(found[1].replace(/\s+/g, ''));
        backup = JSON.parse(text(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
      } catch (e) {
        throw failure('imp_broken');
      }
      if (!backup || backup.app !== 'AROES' || !backup.tables) throw failure('imp_broken');
      if (backup.format > 1) throw failure('backup_newer');
      return backup;
    }
    throw failure('imp_no_backup');
  };
})();
