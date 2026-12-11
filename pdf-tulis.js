/* Penulis PDF kecil: teks saja, huruf Helvetica bawaan PDF, tanpa pustaka luar.
   Dipakai untuk membagikan rincian Split Bill. Huruf di luar Latin-1 diganti "?". */
(function () {
  'use strict';
  const A = window.Arus;
  const P = (A.pdf = {});
  const el = A.el;

  /* Lebar huruf Helvetica (per 1000 satuan) untuk ASCII 32 sampai 126. */
  const W = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
    556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
    1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
    667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
    333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const width = (text, size, bold) => {
    let sum = 0;
    for (const ch of text) { const c = ch.charCodeAt(0); sum += c >= 32 && c <= 126 ? W[c - 32] : 556; }
    return sum * size / 1000 * (bold ? 1.06 : 1);
  };
  const clean = (text) => String(text == null ? '' : text).replace(/[\u2212\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\r\n\t]+/g, ' ').replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
  const esc = (text) => clean(text).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const fit = (text, size, bold, max) => {
    let out = clean(text);
    if (width(out, size, bold) <= max) return out;
    while (out.length > 1 && width(out + '...', size, bold) > max) out = out.slice(0, -1);
    return out + '...';
  };

  const PAGE = { w: 595, h: 842, m: 48 };

  /* doc = { title, subtitle, footer, blocks: [{ head, rows: [{ left, right, note, bold }] }] } */
  P.make = function (doc) {
    const pages = [];
    let ops = null;
    let y = 0;
    const fresh = () => { ops = []; pages.push(ops); y = PAGE.h - PAGE.m; };
    const text = (x, size, bold, value, gray) => {
      ops.push(`${gray ? '0.4 0.4 0.45' : '0 0 0'} rg BT /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td (${esc(value)}) Tj ET`);
    };
    const rule = (gap) => { ops.push(`0.8 0.82 0.86 RG 0.6 w ${PAGE.m} ${(y - gap).toFixed(2)} m ${PAGE.w - PAGE.m} ${(y - gap).toFixed(2)} l S`); };
    const room = (need) => { if (y - need < PAGE.m + 24) fresh(); };
    const inner = PAGE.w - PAGE.m * 2;

    fresh();
    y -= 18; text(PAGE.m, 18, true, fit(doc.title, 18, true, inner));
    if (doc.subtitle) { y -= 18; text(PAGE.m, 10, false, fit(doc.subtitle, 10, false, inner), true); }
    y -= 8; rule(0); y -= 10;
    (doc.blocks || []).forEach((block) => {
      room(40);
      if (block.head) { y -= 18; text(PAGE.m, 12, true, fit(block.head, 12, true, inner)); y -= 4; }
      (block.rows || []).forEach((row) => {
        room(row.note ? 32 : 20);
        y -= 15;
        const right = clean(row.right || '');
        const rightW = right ? width(right, 10.5, row.bold) : 0;
        text(PAGE.m, 10.5, row.bold, fit(row.left, 10.5, row.bold, inner - rightW - 14));
        if (right) { const keep = y; text(PAGE.w - PAGE.m - rightW, 10.5, row.bold, right); y = keep; }
        if (row.note) { y -= 11; text(PAGE.m + 8, 8.5, false, fit(row.note, 8.5, false, inner - 8), true); }
        if (row.line) { rule(4); y -= 4; }
      });
      y -= 6;
    });
    if (doc.footer) {
      pages.forEach((list, i) => { list.push(`0.5 0.5 0.55 rg BT /F1 8 Tf ${PAGE.m} 28 Td (${esc(doc.footer + (pages.length > 1 ? '  -  ' + (i + 1) + '/' + pages.length : ''))}) Tj ET`); });
    }

    /* Susunan berkas: 1 katalog, 2 daftar halaman, 3-4 huruf, lalu pasangan halaman dan isinya. */
    const objects = [];
    const kids = pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ');
    objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objects[2] = `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`;
    objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    pages.forEach((list, i) => {
      const body = list.join('\n');
      objects[5 + i * 2] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + i * 2} 0 R >>`;
      objects[6 + i * 2] = `<< /Length ${body.length} >>\nstream\n${body}\nendstream`;
    });
    let out = '%PDF-1.4\n';
    const offsets = [];
    for (let n = 1; n < objects.length; n++) { offsets[n] = out.length; out += `${n} 0 obj\n${objects[n]}\nendobj\n`; }
    const xref = out.length;
    out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let n = 1; n < objects.length; n++) out += `${String(offsets[n]).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
    return bytes;
  };

  /* Lembar Bagikan bila ada. Bila gagal (misalnya di aplikasi layar utama iPhone), muncul panel
     dengan tombol Bagikan dan Buka yang masing-masing butuh satu ketukan baru. */
  P.deliver = async function (bytes, name) {
    const file = new File([bytes], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
    }
    const url = URL.createObjectURL(file);
    const t = A.t;
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    let sheet = null;
    sheet = A.ui.sheet({
      title: t('split.pdfReady'), className: 'sheet-form',
      body: [el('p', { class: 'field-hint' }, name), el('p', { class: 'field-hint' }, t('split.pdfReadyHint'))],
      footer: [el('div', { class: 'two-cols' },
        canShare ? el('button', { type: 'button', class: 'btn btn-secondary', onclick: async () => { try { await navigator.share({ files: [file], title: name }); } catch (e) { /* dibatalkan */ } } }, t('split.pdfShare')) : el('a', { class: 'btn btn-secondary', href: url, download: name }, t('split.pdfSave')),
        el('a', { class: 'btn btn-primary', href: url, target: '_blank', rel: 'noopener', onclick: () => { setTimeout(() => sheet.close(), 300); } }, t('split.pdfOpen')))]
    });
    setTimeout(() => URL.revokeObjectURL(url), 600000);
    return 'panel';
  };
})();
