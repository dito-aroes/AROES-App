/* Halaman Split Bill yang dibagikan. Seluruh isinya dibaca dari bagian # tautan di browser ini;
   tidak ada yang dikirim ke server GitHub. Satu-satunya permintaan keluar adalah ketukan
   "Saya sudah bayar" (dan membaca siapa yang sudah menandai) ke Apps Script pemilik, dengan kode acak tagihan ini. */
(function () {
  'use strict';
  const root = document.getElementById('app');

  const TEXT = {
    id: {
      loading: 'Memuat tagihan…', bad: 'Tautan ini tidak bisa dibaca. Minta tautan baru dari pengirimnya.',
      paidBy: 'Dibayar oleh', due: 'Tenggat', details: 'Rincian', shares: 'Porsi per orang', total: 'Total', notShared: 'Tidak dibagi (milik sendiri)',
      payer: 'yang membayar', marked: 'Sudah menandai bayar', pay: 'Saya sudah bayar', sure: 'Ketuk lagi untuk memastikan', sending: 'Mengirim…',
      sent: 'Terkirim. Pembuat tagihan akan mengonfirmasi.', fail: 'Gagal mengirim. Coba lagi nanti.', busy: 'Sedang ramai. Coba lagi sebentar lagi.',
      payHint: 'Sudah mentransfer bagianmu? Ketuk namamu di bawah. Ini hanya memberi tahu pembuat tagihan; dia yang mengonfirmasi.',
      foot: 'Dibuat dengan AROES', warn: 'Tautan ini memuat rincian tagihan. Bagikan hanya kepada yang ikut.'
    },
    en: {
      loading: 'Loading bill…', bad: 'This link cannot be read. Ask the sender for a new one.',
      paidBy: 'Paid by', due: 'Due', details: 'Details', shares: 'Share per person', total: 'Total', notShared: 'Not shared (own)',
      payer: 'paid', marked: 'Marked as paid', pay: 'I have paid', sure: 'Tap again to confirm', sending: 'Sending…',
      sent: 'Sent. The person who made the bill will confirm.', fail: 'Could not send. Try again later.', busy: 'Busy right now. Try again shortly.',
      payHint: 'Already transferred your part? Tap your name below. This only tells the person who made the bill; they confirm it.',
      foot: 'Made with AROES', warn: 'This link contains the bill details. Share it only with the people involved.'
    }
  };

  const fromB64 = (text) => {
    const pad = text.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(pad + '==='.slice((pad.length + 3) % 4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  };

  async function decode(hash) {
    const raw = hash.replace(/^#/, '');
    const kind = raw.charAt(0);
    let bytes = fromB64(raw.slice(1));
    if (kind === 'z') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    } else if (kind !== 'j') throw new Error('format');
    const data = JSON.parse(new TextDecoder().decode(bytes));
    if (!data || data.v !== 1 || !Array.isArray(data.m) || !Array.isArray(data.it)) throw new Error('shape');
    return data;
  }

  const el = (tag, props, ...kids) => {
    const node = document.createElement(tag);
    Object.keys(props || {}).forEach((k) => { if (k === 'class') node.className = props[k]; else if (k === 'onclick') node.addEventListener('click', props[k]); else if (k === 'text') node.textContent = props[k]; else node.setAttribute(k, props[k]); });
    kids.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) node.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return node;
  };

  async function main() {
    let data;
    try { data = await decode(location.hash); } catch (e) { root.replaceChildren(el('p', { class: 'error', text: TEXT.id.bad })); return; }
    const T = TEXT[data.L === 'en' ? 'en' : 'id'];
    document.documentElement.lang = data.L === 'en' ? 'en' : 'id';
    document.title = String(data.t || 'Split Bill').slice(0, 60) + ' - AROES';
    const whole = ['IDR', 'JPY', 'KRW', 'VND', 'KHR', 'LAK', 'MMK'].includes(data.c);
    const nf = new Intl.NumberFormat(data.L === 'en' ? 'en-US' : 'id-ID', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
    const money = (n) => (n < 0 ? '-' : '') + data.c + ' ' + nf.format(Math.abs(n));
    const names = {};
    data.m.forEach((m) => { names[m[0]] = m[1]; });
    const dateText = (() => { try { return new Date(data.d + 'T00:00:00').toLocaleDateString(data.L === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return data.d; } })();

    const paid = {};
    const marks = (() => { try { return JSON.parse(localStorage.getItem('split-' + data.b) || '{}'); } catch (e) { return {}; } })();
    const remember = (id) => { marks[id] = 1; try { localStorage.setItem('split-' + data.b, JSON.stringify(marks)); } catch (e) { /* abaikan */ } };
    const canPay = !!(data.pay && data.u && data.k && data.b);

    const request = async (action, extra) => {
      const response = await fetch(data.u, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', cache: 'no-store', referrerPolicy: 'no-referrer',
        body: JSON.stringify(Object.assign({ action: action, bill: data.b, code: data.k }, extra || {}))
      });
      return JSON.parse(await response.text());
    };

    const itemsCard = el('section', { class: 'card' }, el('h2', { text: T.details }),
      ...data.it.map((i) => el('div', { class: 'row' }, el('span', { class: 'name', text: i[0] }), el('span', { class: 'amt', text: money(i[1]) }),
        el('span', { class: 'sub', text: (i[2] && i[2].length ? i[2].map((id) => names[id] || '?').join(', ') : T.notShared) }))),
      ...(data.x || []).map((x) => el('div', { class: 'row' }, el('span', { class: 'name', text: x[0] }), el('span', { class: 'amt', text: money(x[1]) }))),
      el('div', { class: 'row total' }, el('span', { text: T.total }), el('span', { class: 'amt', text: money(data.tot) })));

    const people = el('section', { class: 'card' }, el('h2', { text: T.shares }));
    function drawPeople() {
      Array.from(people.querySelectorAll('.person')).forEach((n) => n.remove());
      data.m.forEach((m) => {
        const isPayer = data.pay ? m[0] === 'me' : m[1] === data.p;
        const status = paid[m[0]] || marks[m[0]] ? el('span', { class: 'badge ok', text: T.marked }) : null;
        const box = el('div', { class: 'person' },
          el('div', { class: 'row' }, el('span', { class: 'name', text: m[1] }), el('strong', { class: 'amt', text: money(m[2]) })),
          isPayer ? el('span', { class: 'badge pay', text: T.payer }) : null,
          status);
        if (canPay && m[0] !== 'me' && !paid[m[0]] && !marks[m[0]]) {
          let armed = false;
          const button = el('button', { type: 'button', class: 'primary', text: T.pay });
          const note = el('p', { class: 'error' });
          button.addEventListener('click', async () => {
            if (!armed) { armed = true; button.textContent = T.sure; return; }
            button.disabled = true; button.textContent = T.sending; note.textContent = '';
            try {
              const result = await request('splitPay', { member: m[0] });
              if (result && result.ok) { paid[m[0]] = 1; remember(m[0]); drawPeople(); return; }
              note.textContent = result && result.error === 'busy' ? T.busy : T.fail;
            } catch (e) { note.textContent = T.fail; }
            armed = false; button.disabled = false; button.textContent = T.pay;
          });
          box.append(button, note);
        }
        people.append(box);
      });
    }
    drawPeople();

    root.replaceChildren(
      el('header', null, el('h1', { text: data.t }), el('p', { class: 'muted', text: [dateText, T.paidBy + ' ' + data.p, data.due ? T.due + ' ' + data.due : ''].filter(Boolean).join('  |  ') })),
      canPay ? el('p', { class: 'muted', text: T.payHint }) : null,
      itemsCard, people,
      el('p', { class: 'notice', text: T.warn }),
      el('p', { class: 'foot', text: T.foot }));

    if (canPay) {
      try { const view = await request('splitView'); if (view && view.ok) { (view.paid || []).forEach((id) => { paid[id] = 1; }); drawPeople(); } } catch (e) { /* tanpa status */ }
    }
  }
  main();
})();
