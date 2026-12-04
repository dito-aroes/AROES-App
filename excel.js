/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : excel.js
 * Fungsi : Membuat file Excel (.xlsx) langsung di HP, tanpa server
 *          tambahan dan tanpa library luar.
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

  /* Indeks gaya: 1 judul kolom, 2 rupiah, 3 tanggal, 4 persen */
  const STYLE = { rp: 2, date: 3, pct: 4 };

  function cell(ref, value, type) {
    if (value === '' || value === null || value === undefined) return '';
    if (type === 'date' && A.isDate(value)) return '<c r="' + ref + '" s="3"><v>' + serial(value) + '</v></c>';
    if (typeof value === 'number' && isFinite(value)) return '<c r="' + ref + '"' + (STYLE[type] ? ' s="' + STYLE[type] + '"' : '') + '><v>' + value + '</v></c>';
    return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(value) + '</t></is></c>';
  }

  function worksheet(sheet) {
    const header = '<row r="1">' + sheet.columns.map((c, i) => '<c r="' + columnName(i) + '1" t="inlineStr" s="1"><is><t>' + esc(c.title) + '</t></is></c>').join('') + '</row>';
    const rows = sheet.rows.map((row, r) => '<row r="' + (r + 2) + '">' + row.map((value, i) => {
      const column = sheet.columns[i];
      const type = value && typeof value === 'object' ? value.type : column.type;
      return cell(columnName(i) + (r + 2), value && typeof value === 'object' ? value.value : value, type);
    }).join('') + '</row>').join('');
    const cols = '<cols>' + sheet.columns.map((c, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (c.width || 16) + '" customWidth="1"/>').join('') + '</cols>';
    const filter = sheet.filter && sheet.rows.length ? '<autoFilter ref="A1:' + columnName(sheet.columns.length - 1) + (sheet.rows.length + 1) + '"/>' : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="15"/>' + cols + '<sheetData>' + header + rows + '</sheetData>' + filter + '</worksheet>';
  }

  const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;Rp&quot; #,##0;\\-&quot;Rp&quot; #,##0"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/></numFmts>' +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2B2F4A"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
    '<xf numFmtId="9" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

  X.workbook = function (sheets) {
    const files = [
      {
        name: '[Content_Types].xml',
        text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
          '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
          '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
          '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
          sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'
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
          '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
      },
      { name: 'xl/styles.xml', text: STYLES }
    ];
    sheets.forEach((s, i) => files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', text: worksheet(s) }));
    return zip(files);
  };

  /* ---------- Isi laporan ---------- */
  X.report = function (data) {
    const t = A.t;
    const settings = data.settings;
    const cat = (id, type) => A.categoryInfo(id, type, settings).name;
    const col = (title, width, type) => ({ title: title, width: width, type: type });
    const txs = A.insights.sortRecent(data.transactions).reverse();
    const range = { start: '0000-01-01', end: '9999-12-31' };
    const sum = A.insights.summarize(txs, range);
    const effect = (x) => A.insights.incomeOf(x) - A.insights.expenseOf(x);
    const account = (id) => (id ? A.accountInfo(id, settings).name : '');

    const transactions = {
      name: t('xl.sheetTx'), filter: true,
      columns: [col(t('xl.date'), 13, 'date'), col(t('xl.time'), 8), col(t('xl.type'), 14), col(t('xl.category'), 20),
        col(t('xl.account'), 18), col(t('xl.toAccount'), 18), col(t('xl.amount'), 16, 'rp'),
        col(t('xl.fee'), 18, 'rp'), col(t('xl.effect'), 18, 'rp'), col(t('xl.note'), 32), col(t('xl.merchant'), 24), col(t('xl.source'), 14), col(t('xl.review'), 11),
        col(t('xl.proof'), 60)],
      rows: txs.map((x) => [x.date, x.time || '', t('type.' + x.type), cat(x.category, x.type), account(x.account), account(x.toAccount),
        x.amount, x.fee || 0, effect(x), x.note || '', x.merchant || '', x.source || '', x.review ? t('xl.yes') : '',
        (x.attachments || []).map((f) => 'https://drive.google.com/file/d/' + f.id + '/view').join(' ')])
    };

    /* Talangan teman ditampilkan bila pernah dipakai, tetapi tidak ikut total. */
    const funds = A.accountList(settings).filter((a) => a.active || txs.some((x) => A.insights.involves(x, a.id)));
    const balances = funds.map((a) => {
      const counted = txs.filter((x) => A.insights.afterOpening(x, a));
      const flow = A.insights.accountFlow(counted, a.id, range);
      return { a: a, flow: flow, balance: A.insights.balanceOf(txs, a) };
    });
    const fundSheet = {
      name: t('xl.sheetFunds'),
      columns: [col(t('xl.account'), 22), col(t('xl.opening'), 16, 'rp'), col(t('xl.openingDate'), 15, 'date'), col(t('xl.incomeCol'), 16, 'rp'),
        col(t('xl.expenseCol'), 16, 'rp'), col(t('xl.transferIn'), 16, 'rp'), col(t('xl.transferOut'), 16, 'rp'), col(t('xl.balance'), 18, 'rp'), col(t('xl.active'), 10)],
      rows: balances.map((b) => [b.a.name, b.a.opening === null ? '' : b.a.opening, b.a.openingDate, b.flow.income, b.flow.expense,
        b.flow.transferIn, b.flow.transferOut, b.balance, b.a.active ? t('xl.yes') : ''])
        .concat([[t('acc.total'), '', '', '', '', '', '', A.sum(balances.filter((b) => b.a.active && A.isMoneyAccount(b.a.id)), (b) => b.balance), '']])
    };

    const first = txs.length ? txs[0].date : '';
    const last = txs.length ? txs[txs.length - 1].date : '';
    const summary = {
      name: t('xl.sheetSummary'),
      columns: [col(t('xl.metric'), 36), col(t('xl.value'), 28)],
      rows: [
        [t('xl.income'), { value: sum.income, type: 'rp' }],
        [t('xl.expense'), { value: sum.expense, type: 'rp' }],
        [t('xl.fees'), { value: sum.fees, type: 'rp' }],
        [t('xl.net'), { value: sum.net, type: 'rp' }],
        [t('xl.count'), txs.length],
        [t('xl.period'), first ? A.fmtDate(first) + ' - ' + A.fmtDate(last) : ''],
        [t('xl.exported'), A.fmtDate(A.today()) + ' ' + A.timeNow()]
      ]
    };

    const byCategory = {
      name: t('xl.sheetCategory'),
      columns: [col(t('xl.category'), 24), col(t('xl.expenseCol'), 18, 'rp'), col(t('xl.share'), 10, 'pct')],
      rows: sum.categories.map((c) => [cat(c.id, 'pengeluaran'), c.amount, c.share])
    };

    const months = new Map();
    for (const x of txs) {
      const key = x.date.slice(0, 7);
      const m = months.get(key) || { income: 0, expense: 0 };
      m.income += A.insights.incomeOf(x);
      m.expense += A.insights.expenseOf(x);
      months.set(key, m);
    }
    const byMonth = {
      name: t('xl.sheetMonth'),
      columns: [col(t('xl.month'), 20), col(t('xl.incomeCol'), 18, 'rp'), col(t('xl.expenseCol'), 18, 'rp'), col(t('xl.netCol'), 18, 'rp')],
      rows: Array.from(months, ([key, m]) => [A.fmtDate(key + '-01', { month: 'long', year: 'numeric' }), m.income, m.expense, m.income - m.expense])
    };

    const repeat = (r) => (r.repeatEvery ? A.repeatLabel(r) + (r.autoNext ? ', ' + t('rem.fixedShort') : '') : '');
    const reminders = {
      name: t('xl.sheetReminders'), filter: true,
      columns: [col(t('xl.title'), 30), col(t('xl.due'), 13, 'date'), col(t('xl.category'), 18), col(t('xl.estimate'), 16, 'rp'), col(t('xl.repeat'), 18),
        col(t('xl.notify'), 20), col(t('xl.location'), 28), col(t('xl.link'), 32), col(t('xl.phone'), 18), col(t('xl.note'), 32), col(t('xl.status'), 10)],
      rows: data.reminders.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((r) => [
        r.title, r.dueDate, cat(r.category, 'pengeluaran'), r.estCost || 0, repeat(r),
        (r.offsets || []).map((o) => 'H-' + o).concat('H').join(', '), r.location || '', r.link || '', r.phone || '', r.note || '',
        r.status === 'selesai' ? t('rem.group.done') : ''])
    };
    const reminderLog = {
      name: t('xl.sheetReminderLog'), filter: true,
      columns: [col(t('xl.title'), 30), col(t('xl.doneDate'), 15, 'date'), col(t('xl.due'), 13, 'date'), col(t('xl.cost'), 16, 'rp'), col(t('xl.fee'), 12, 'rp'), col(t('xl.note'), 32)],
      rows: data.reminderLog.slice().sort((a, b) => a.doneDate.localeCompare(b.doneDate)).map((r) => [r.title, r.doneDate, r.dueDate, r.cost || 0, r.fee || 0, r.note || ''])
    };
    return X.workbook([transactions, fundSheet, summary, byCategory, byMonth, reminders, reminderLog]);
  };

  /* Di iPhone membuka lembar Bagikan (Simpan ke File, Mail, Excel). */
  X.export = async function () {
    try {
      const bytes = X.report(A.store.data);
      const name = 'AROES-' + A.today() + '.xlsx';
      const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const file = new File([bytes], name, { type: type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
      }
      const url = URL.createObjectURL(file);
      const link = A.el('a', { href: url, download: name });
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      A.ui.toast(A.t('export.done'), 'success');
    } catch (e) {
      console.error(e);
      A.ui.toast(A.t('export.failed'), 'error');
    }
  };
})();
