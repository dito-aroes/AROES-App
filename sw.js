/* =====================================================================
 * AROES - APLIKASI WEB
 * File   : sw.js (service worker)
 * Fungsi : Membuat aplikasi bisa dibuka saat offline dan menampilkan
 *          notifikasi pengingat dan transaksi.
 * Catatan: Setiap kali memperbarui file aplikasi, naikkan VERSI di bawah.
 * ===================================================================== */
'use strict';
importScripts('pengingat-core.js');

const VERSI = '1.45.0';
const SHELL = 'arus-shell-' + VERSI;
const DATA = 'arus-data';
const FILES = [
  './', 'index.html', 'styles.css', 'tema.js', 'manifest.webmanifest',
  'util.js', 'bantuan.js', 'splash.js', 'i18n.js', 'panduan.js', 'faq.js', 'perangkat.js', 'kategori.js', 'pengingat-core.js', 'insights.js', 'kurs.js', 'utang.js', 'anggaran.js', 'lokasi.js', 'store.js', 'demo.js', 'alatdev.js', 'awal.js', 'mingguan.js', 'urutan.js', 'ikon.js', 'ikonpak.js', 'ui.js', 'grafik.js', 'excel.js', 'notifikasi.js',
  'lampiran.js', 'kunci.js', 'pdf-tulis.js', 'foto.js', 'bagikan.js', 'mutasi.js', 'kartu.js', 'tumpukan.js', 'form-transaksi.js', 'form-pengingat.js', 'kalender.js', 'profil.js', 'halaman-beranda.js', 'halaman-dana.js', 'halaman-aset.js', 'halaman-grafik.js', 'halaman-riwayat.js', 'halaman-pengingat.js', 'halaman-notif.js', 'halaman-atur.js', 'app.js',
  'ikon-whatsapp.svg', 'logo-tanda.svg', 'logo-tulisan.svg', 'logo-tanda-terang.svg', 'logo-tulisan-terang.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL)
    .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('arus-shell-') && k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Jaringan dulu (supaya pembaruan cepat terasa), lalu salinan offline. */
self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const fallback = async () => (await cache.match(request, { ignoreSearch: true })) ||
      (request.mode === 'navigate' ? cache.match('index.html') : undefined);
    const network = fetch(request, { cache: 'no-cache' }).then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    });
    const timeout = new Promise((resolve) => setTimeout(resolve, 3500));
    try {
      const first = await Promise.race([network, timeout]);
      if (first) return first;
      return (await fallback()) || network;
    } catch (e) {
      return (await fallback()) || Response.error();
    }
  })());
});

/* Catatan developer: beberapa puluh kejadian notifikasi terakhir, tanpa isinya. */
let noting = Promise.resolve();
function note(kind, message) {
  noting = noting.then(async () => {
    const cache = await caches.open(DATA);
    const url = new URL('devlog.json', self.registration.scope).href;
    const hit = await cache.match(url);
    const list = (hit ? await hit.json() : []).slice(-29);
    list.push({ at: Date.now(), k: kind, m: String(message).slice(0, 120) });
    await cache.put(url, new Response(JSON.stringify(list), { headers: { 'Content-Type': 'application/json' } }));
  }).catch(() => {});
  return noting;
}

function localToday() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}

async function readSnapshot() {
  try {
    const cache = await caches.open(DATA);
    const hit = await cache.match(new URL('snapshot.json', self.registration.scope).href);
    return hit ? await hit.json() : null;
  } catch (e) {
    return null;
  }
}

/* Push pengingat tidak membawa isi: teksnya disusun di HP ini. */
async function showReminders() {
  const snapshot = await readSnapshot();
  const today = localToday();
  const messages = self.ArusReminder.pushMessages(snapshot, today, Date.now());
  note('push', 'pengingat: ' + messages.length + ' notifikasi' + (snapshot ? '' : ', tanpa salinan data'));
  for (const message of messages) {
    await self.registration.showNotification(message.title, {
      body: message.body, tag: message.tag, icon: 'icon-192.png', data: { url: message.url },
      requireInteraction: !!message.sticky
    });
  }
  if (snapshot && self.navigator.setAppBadge) {
    const count = self.ArusReminder.attentionCount(snapshot.reminders, today);
    if (count) await self.navigator.setAppBadge(count).catch(() => {});
  }
}

/* Push transaksi membawa teks yang sudah dibuka sandinya oleh iPhone. */
async function showTransaction(data) {
  const valid = !!data && (data.t === 'tx' || data.t === 'rem') && typeof data.title === 'string' && !!data.title;
  const url = valid && /^\.\/#(riwayat|pengingat|dana|grafik)(\/[A-Za-z0-9_-]+)?$/.test(data.url || '') ? data.url : './#riwayat';
  await self.registration.showNotification(valid ? data.title : 'AROES', {
    body: valid ? String(data.body || '') : 'Ada transaksi baru. Ketuk untuk meninjau.',
    tag: valid && data.tag ? String(data.tag) : 'arus-tx', icon: 'icon-192.png', data: { url: url }
  });
  await note('push', valid ? 'transaksi diterima' : 'isi push tidak terbaca');
  /* Aplikasi yang sedang terbuka langsung memuat data terbaru. */
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  windows.forEach((w) => w.postMessage({ type: 'arus-sync' }));
}

/* Setiap push harus menghasilkan notifikasi (syarat iPhone). */
self.addEventListener('push', (event) => {
  const failed = (e) => note('error', 'notifikasi gagal tampil: ' + (e && e.message)).then(() => { throw e; });
  if (!event.data) return event.waitUntil(showReminders().catch(failed));
  let data = null;
  try { data = event.data.json(); } catch (e) { data = null; }
  return event.waitUntil(showTransaction(data).catch(failed));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.registration.scope).href;
  note('ketuk', url.split('#')[1] || 'beranda');
  /* Tujuannya juga dititipkan: bila pesan atau alamatnya tidak sampai ke
     aplikasi (bisa terjadi di iPhone), aplikasi membacanya saat tampil. */
  const keep = caches.open(DATA)
    .then((cache) => cache.put(new URL('pending-open.json', self.registration.scope).href,
      new Response(JSON.stringify({ url: url, at: Date.now() }), { headers: { 'Content-Type': 'application/json' } })))
    .catch(() => {});
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find((w) => w.url.startsWith(self.registration.scope));
    if (open) {
      await keep;
      open.postMessage({ type: 'arus-open', url: url });
      return open.focus();
    }
    const opened = self.clients.openWindow(url);
    await keep;
    return opened;
  })());
});
