// Membuat PDF panduan (Indonesia dan Inggris) dari web/panduan.js.
// Jalankan setiap rilis: node alat/buat-panduan.js
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
/* Di folder proyek website ada di web/; di repository GitHub ada di folder utama. */
const web = fs.existsSync(path.join(root, 'web')) ? path.join(root, 'web') : root;
const read = (f) => fs.readFileSync(path.join(web, f), 'utf8');

const box = { Arus: {} };
box.window = box;
vm.runInNewContext(read('panduan.js'), box);
const guide = box.Arus.GUIDE;
const about = box.Arus.ABOUT;
const setup = box.Arus.SETUP;
const version = /A\.VERSION = '([^']+)'/.exec(read('util.js'))[1];
const released = new RegExp('## ' + version.replace(/\./g, '\\.') + ' \\((\\d+ \\S+ \\d{4})\\)').exec(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
if (!released) throw new Error('CHANGELOG.md belum memuat versi ' + version);

const LANGS = [
  { i: 0, code: 'id', file: 'panduan-aroes-id.pdf', title: 'Panduan AROES', lead: 'Penjelasan fitur dan cara memakainya', stamp: 'Versi ' + version + ', ' + released[1].replace('Des', 'Desember'), page: 'Halaman' },
  { i: 1, code: 'en', file: 'aroes-guide-en.pdf', title: 'AROES Guide', lead: 'What each feature does and how to use it', stamp: 'Version ' + version + ', ' + released[1].replace('Des', 'December'), page: 'Page' }
];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const logo = 'data:image/svg+xml;base64,' + Buffer.from(read('logo-tanda-terang.svg')).toString('base64');

function html(l) {
  const t = (pair) => esc(pair[l.i]);
  const intro = '<section class="about"><h2>' + t(about.title) + '</h2><p class="name">' + esc(about.name) + '</p><p class="tag">' + esc(about.tagline) + '</p>' +
    about.text.map((p) => '<p class="body">' + t(p) + '</p>').join('') + '<h3>' + t(about.usesTitle) + '</h3><ul>' +
    about.uses.map((u) => '<li><strong>' + t(u[0]) + ':</strong> ' + t(u[1]) + '</li>').join('') + '</ul></section>';
  const sections = guide.map((s) => '<section><h2>' + t(s.title) + '</h2>' + s.items.map((x) =>
    '<article><h3>' + t(x.name) + '</h3><p>' + t(x.text) + '</p>' +
    ['iphone', 'android', 'desktop'].filter((d) => x[d]).map((d) => '<p class="device">' + t(x[d]) + '</p>').join('') + '</article>').join('') + '</section>').join('');
  const rich = (pair) => t(pair).split('**').map((p, i) => (i % 2 ? '<strong>' + p + '</strong>' : p)).join('');
  let n = 0;
  const step = (s) => '<article><h3>' + (++n) + '. ' + t(s.name) + '</h3><ul>' + s.lines.map((x) => '<li>' + rich(x) + '</li>').join('') + '</ul>' + (s.result ? '<p class="device">' + rich(s.result) + '</p>' : '') + '</article>';
  const install = '<section class="setup"><h2>' + t(setup.title) + '</h2><p>' + t(setup.lead) + '</p><h3>' + t(setup.disclaimerTitle) + '</h3>' + setup.disclaimer.map((x) => '<p>' + rich(x) + '</p>').join('') + '<h3>' + t(setup.needTitle) + '</h3><ul>' + setup.need.map((x) => '<li>' + rich(x) + '</li>').join('') + '</ul>' +
    '<h2>' + t(setup.partPhone) + '</h2><ul>' + setup.needPhone.map((x) => '<li>' + rich(x) + '</li>').join('') + '</ul>' + [setup.copyToBrowser.iphone, setup.copyToBrowser.android].map(step).join('') + '<p>' + (l.i ? 'Then follow steps 2 to 4 of the laptop path below.' : 'Lanjutkan dengan langkah pasang, terbitkan, dan kode sambung pada jalan laptop di bawah.') + '</p>' + [setup.phoneConnect.iphone, setup.phoneConnect.android].map(step).join('') + '<article><h3>' + t(setup.fallbackTitle) + '</h3><ul>' + setup.fallback.map((x) => '<li>' + rich(x) + '</li>').join('') + '</ul></article>' +
    '<h2>' + t(setup.part1) + '</h2><p class="link">Template: <a href="' + box.Arus.TEMPLATE_URL + '">' + box.Arus.TEMPLATE_URL + '</a></p>' + setup.steps.map(step).join('') +
    '<h2>' + t(setup.part2) + '</h2>' + [setup.phone.iphone, setup.phone.android, setup.phone.desktop, setup.login].map(step).join('') +
    '<h2>' + t(setup.troubleTitle) + '</h2>' + setup.trouble.map((x) => '<article><h3>' + t(x[0]) + '</h3><p>' + rich(x[1]) + '</p></article>').join('') + '<p class="device">' + t(setup.safety) + '</p></section>';
  return '<!doctype html><html lang="' + l.code + '"><meta charset="utf-8"><title>' + l.title + ' ' + version + '</title><style>' +
    'body{font:11pt/1.5 Inter,"Liberation Sans",Arial,sans-serif;color:#13203a;margin:0}' +
    'header{display:flex;gap:14px;align-items:center;border-bottom:3px solid #1768c9;padding-bottom:12px}header img{width:56px;height:56px;object-fit:contain}' +
    'h1{font-size:22pt;margin:0;line-height:1.2}header p{margin:2px 0 0;color:#52617a}' +
    'nav{margin:14px 0 4px;color:#52617a;font-size:10pt}' +
    'h2{font-size:14pt;color:#1768c9;margin:20px 0 6px;break-after:avoid}' +
    'article{break-inside:avoid;margin:0 0 9px}h3{font-size:11pt;margin:0 0 1px}p{margin:0}' +
    '.device{margin-top:2px;padding-left:10px;border-left:2px solid #b9cdea;color:#3c4b66}' +
    '.setup{break-after:page}.link{font-size:9.5pt;overflow-wrap:anywhere;margin-bottom:8px}.setup ul{margin:2px 0}' +
    '.about{break-after:page}.about .name{font-size:30pt;font-weight:700;letter-spacing:.08em;margin-top:14px;line-height:1.2}' +
    '.about .tag{font-size:13pt;color:#1768c9;margin-bottom:12px}.about .body{margin-bottom:8px;max-width:150mm}.about h3{margin:14px 0 4px;font-size:12pt}ul{margin:0;padding-left:18px}li{margin:0 0 5px}' +
    'footer{margin-top:22px;border-top:1px solid #d5deec;padding-top:8px;font-size:9.5pt;color:#52617a}' +
    '</style><header><img alt="" src="' + logo + '"><div><h1>' + l.title + '</h1><p>' + l.lead + '. ' + l.stamp + '.</p></div></header>' +
    intro + install + '<nav>' + guide.map((s) => t(s.title)).join(', ') + '</nav>' + sections +
    '<footer>AROES, Keep Life in Flow. https://github.com/dito-aroes/AROES-App</footer></html>';
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const l of LANGS) {
    await page.setContent(html(l), { waitUntil: 'load' });
    await page.pdf({
      path: path.join(web, l.file), format: 'A4', printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: '<div style="width:100%;font-size:8px;color:#7a869c;text-align:center">' + l.page + ' <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
      margin: { top: '16mm', bottom: '18mm', left: '17mm', right: '17mm' }
    });
    console.log('dibuat web/' + l.file + ' (' + version + ')');
  }
  await browser.close();
})();
