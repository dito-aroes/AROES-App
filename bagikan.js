/* Tautan Split Bill: rincian tagihan dipadatkan ke bagian # di ujung alamat halaman split.html.
   Bagian itu tidak pernah dikirim ke server mana pun; halaman membacanya di browser teman. */
(function () {
  'use strict';
  const A = window.Arus;
  const B = (A.bagikan = {});

  const toB64 = (bytes) => {
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  /* Kode acak tagihan: hanya pemegang tautan yang tahu, dan hanya dipakai untuk menandai bayar. */
  B.newCode = function () {
    const bytes = new Uint8Array(18);
    crypto.getRandomValues(bytes);
    return 'k' + toB64(bytes);
  };

  /* Isi tautan. s = nota Split Bill yang sedang diperiksa. */
  B.payload = function (s, code, url) {
    const t = A.t;
    const sp = s.split;
    const cur = s.currency || A.BASE;
    const shares = A.splitShares(s);
    const nameOf = (id) => (id === 'me' ? t('shared.you') : (sp.members.find((m) => m.id === id) || { name: '?' }).name);
    const rows = [];
    s.items.forEach((i) => {
      if (!i.name.trim()) return;
      if (i.sub && rows.length) { rows[rows.length - 1].subs.push(i.name.trim()); return; }
      rows.push({ item: i, subs: [] });
    });
    const extras = [['scan.tax', s.tax], ['scan.service', s.service], ['scan.other', s.other], ['scan.discount', s.discount ? -Math.abs(s.discount) : 0], ['split.pdfRounding', s.rounding]]
      .filter((x) => x[1]).map((x) => [t(x[0]), x[1]]);
    const payerMe = sp.payer === 'me';
    return {
      v: 1, b: sp.billId, k: code, u: url, L: A.lang,
      t: (s.merchant.trim() || t('scan.receipt')).slice(0, 60), d: s.date, c: cur,
      p: nameOf(sp.payer), pay: payerMe, due: payerMe ? '' : sp.due || '',
      m: ['me'].concat(sp.members.map((m) => m.id)).filter((id) => id === 'me' || shares[id] > 0)
        .map((id) => [id, nameOf(id), shares[id] || 0]),
      it: rows.map((r) => [r.item.name.trim() + (r.subs.length ? ' (' + r.subs.join(', ') + ')' : ''), r.item.amount, A.splitWho(s, r.item)]),
      x: extras, tot: A.receiptTotal(s)
    };
  };

  /* Mengemas ke "z" + data terkompresi bila peramban bisa, selain itu "j" + JSON. */
  B.encode = async function (payload) {
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    if (typeof CompressionStream === 'function') {
      try {
        const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
        return 'z' + toB64(new Uint8Array(await new Response(stream).arrayBuffer()));
      } catch (e) { /* tanpa kompresi */ }
    }
    return 'j' + toB64(bytes);
  };

  B.page = () => new URL('split.html', location.href).href;

  /* Mendaftarkan tagihan ke server (supaya "sudah bayar" dari halaman diterima) lalu mengembalikan tautannya. */
  B.link = async function (s) {
    const sp = s.split;
    if (!sp.billId) sp.billId = A.uid();
    if (!sp.shareCode) sp.shareCode = B.newCode();
    const cfg = A.store.config;
    const url = cfg && cfg.url ? cfg.url : '';
    const members = sp.members.filter((m) => m.name && m.name.trim()).map((m) => ({ id: m.id, name: m.name.trim() }));
    if (url && sp.payer === 'me' && members.length) {
      A.store.enqueue({ type: 'splitShare', billId: sp.billId, token: sp.shareCode, title: (s.merchant.trim() || A.t('scan.receipt')).slice(0, 60), currency: s.currency || A.BASE, members: members });
    }
    const payload = B.payload(s, sp.shareCode, url);
    return B.page() + '#' + (await B.encode(payload));
  };
})();
