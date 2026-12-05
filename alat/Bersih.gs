/* =====================================================================
 * AROES - ALAT SEKALI PAKAI (bukan bagian aplikasi)
 * File   : Bersih.gs
 * Fungsi : Mengosongkan data. Dijalankan manual dari editor Apps Script.
 *          Sebelum menghapus, seluruh spreadsheet disalin sebagai cadangan.
 *          HAPUS FILE INI setelah selesai dipakai.
 *
 * Pilih salah satu, lalu klik Run:
 *   bersihkanCatatan   : transaksi, pengingat, aset, dan log dikosongkan.
 *                        Sumber dana, kategori, dan pengaturan TETAP.
 *   bersihkanSemuanya  : sama, ditambah pengaturan kembali ke bawaan.
 *
 * Yang tidak disentuh: kode rahasia, alamat /exec, jadwal otomatis,
 * dan file lampiran di Google Drive.
 * ===================================================================== */

function bersihkanCatatan() { kosongkan_(false); }

function bersihkanSemuanya() { kosongkan_(true); }

function kosongkan_(termasukPengaturan) {
  withLock_(function () {
    const ss = getSS_();
    const waktu = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH.mm');
    const cadangan = ss.copy('AROES - Cadangan ' + waktu);
    cadangan.insertSheet('Cadangan Pengaturan').getRange(1, 1).setValue(prop_('SETTINGS') || '{}');

    /* Acara di kalender AROES ikut dihapus, supaya tidak tertinggal. */
    readAll_(SHEETS.reminders).forEach(calForget_);

    const daftar = ['tx', 'reminders', 'reminderLog', 'notifLog', 'inbox', 'assets', 'assetHistory', 'trash'];
    if (termasukPengaturan) daftar.push('rules');
    daftar.filter(function (k) { return SHEETS[k]; }).forEach(function (k) {
      const sh = sheet_(SHEETS[k]);
      const baris = sh.getLastRow() - 1;
      /* Baris judul tetap ada. */
      if (baris > 0) sh.getRange(2, 1, baris, sh.getLastColumn()).clearContent();
      Logger.log(SHEETS[k].name + ': ' + Math.max(0, baris) + ' baris dikosongkan');
    });

    setProp_('RIWAYAT', '');
    setProp_('RIWAYAT_UBAH', '');
    if (termasukPengaturan) setProp_('SETTINGS', '{}');

    Logger.log('SELESAI. Cadangan: ' + cadangan.getUrl());
    Logger.log('Sekarang di HP: Pengaturan, Putuskan sambungan, lalu sambungkan lagi.');
  });
}
