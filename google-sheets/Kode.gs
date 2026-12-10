/**
 * DETEKTIF ALAM - penerima data ke Google Sheets (Google Apps Script) - versi web + medali
 *
 * CARA PASANG
 * 1. Buat Google Sheets baru, misalnya "Data Detektif Alam".
 * 2. Menu Ekstensi > Apps Script. Hapus isi lama, tempel seluruh kode ini, lalu simpan.
 * 3. Ganti KUNCI di bawah. Isinya harus sama dengan KUNCI di kode ActionScript.
 * 4. Pilih fungsi "siapkan" di bagian atas editor, klik Jalankan, lalu izinkan akses.
 *    Fungsi ini membuat lembar database: Pemain, Hasil, Ular, Medali, dan Selesai beserta judul kolomnya.
 * 5. Terapkan > Penerapan baru > ikon roda gigi > Aplikasi web.
 *    Jalankan sebagai: Saya.  Yang memiliki akses: Siapa saja.  Klik Terapkan.
 * 6. Salin URL aplikasi web (berakhiran /exec) ke variabel URL_SHEETS di js/game.js (versi web).
 *
 * VERSI WEB + MEDALI: ada lembar baru "Medali" dan kolom medali di lembar "Selesai".
 * Jika Sheets lama sudah dipakai, cukup jalankan "siapkan" sekali lagi (judul kolom ikut diperbarui),
 * lalu Terapkan > Kelola penerapan > Edit > Versi baru > Terapkan.
 *
 * Setiap kali kode ini diubah: Terapkan > Kelola penerapan > Edit > Versi baru > Terapkan.
 * Lembar Ringkasan (bintang tiap pemain) diperbarui otomatis setiap ada data masuk.
 * Jika perlu, bisa juga lewat menu "Detektif Alam" > "Perbarui ringkasan".
 */

const KUNCI = 'ganti-dengan-kata-kunci';

const LEMBAR = {
  Pemain: ['waktu_daftar', 'id_pemain', 'nama', 'kelas', 'sekolah', 'terakhir_aktif'],
  Hasil: ['waktu', 'uid', 'id_pemain', 'nama', 'kelas', 'sekolah', 'level', 'skor_papan', 'jawaban_benar', 'bintang', 'ending', 'petunjuk_ditemukan'],
  Ular: ['waktu', 'uid', 'id_pemain', 'nama', 'kelas', 'sekolah', 'level', 'bintang', 'hasil', 'dari_kuis'],
  Medali: ['waktu', 'uid', 'id_pemain', 'nama', 'kelas', 'sekolah', 'level', 'medali', 'rekor_medali', 'jawaban_benar', 'skor_papan', 'menang_ular', 'lencana_baru'],
  Selesai: ['waktu', 'uid', 'id_pemain', 'nama', 'kelas', 'sekolah', 'total_bintang', 'ending_diraih', 'medali_emas', 'medali_perak', 'medali_perunggu', 'lencana']
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Detektif Alam')
    .addItem('Siapkan lembar', 'siapkan')
    .addItem('Perbarui ringkasan', 'buatRingkasan')
    .addToUi();
}

// Membuat lembar dan judul kolom jika belum ada (aman dijalankan berulang)
function siapkan() {
  Object.keys(LEMBAR).forEach(function (nama) { ambilLembar_(nama); });
}

function ambilLembar_(nama) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nama);
  if (!sh) { sh = ss.insertSheet(nama); }
  if (sh.getLastRow() === 0) {
    sh.appendRow(LEMBAR[nama]);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, LEMBAR[nama].length).setFontWeight('bold');
  } else if (LEMBAR[nama] && sh.getLastColumn() < LEMBAR[nama].length) {
    // lembar lama: tambahkan judul kolom baru (mis. kolom medali)
    sh.getRange(1, 1, 1, LEMBAR[nama].length).setValues([LEMBAR[nama]]).setFontWeight('bold');
  }
  return sh;
}

// Menerima data dari game (POST)
function doPost(e) {
  const p = (e && e.parameter) || {};
  if (p.kunci !== KUNCI) { return balas_({ ok: false, pesan: 'kunci salah' }); }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sekarang = new Date();
    if (p.aksi === 'daftar') {
      daftar_(p, sekarang);
    } else if (p.aksi === 'hasil') {
      tambah_('Hasil', p.uid, [sekarang, p.uid, p.id_pemain, p.nama, p.kelas, p.sekolah,
        Number(p.level), Number(p.skor_papan), Number(p.benar), Number(p.bintang), p.ending, Number(p.petunjuk)]);
    } else if (p.aksi === 'ular') {
      tambah_('Ular', p.uid, [sekarang, p.uid, p.id_pemain, p.nama, p.kelas, p.sekolah,
        Number(p.level), Number(p.bintang), p.hasil, p.dari_kuis]);
    } else if (p.aksi === 'medali') {
      tambah_('Medali', p.uid, [sekarang, p.uid, p.id_pemain, p.nama, p.kelas, p.sekolah,
        Number(p.level), p.medali, p.rekor, Number(p.benar), Number(p.skor_papan), p.menang_ular, p.lencana_baru || '']);
    } else if (p.aksi === 'selesai') {
      tambah_('Selesai', p.uid, [sekarang, p.uid, p.id_pemain, p.nama, p.kelas, p.sekolah,
        Number(p.total_bintang), Number(p.ending_diraih), Number(p.medali_emas || 0), Number(p.medali_perak || 0),
        Number(p.medali_perunggu || 0), p.lencana || '']);
    } else {
      return balas_({ ok: false, pesan: 'aksi tidak dikenal' });
    }
    // lembar Ringkasan ikut diperbarui otomatis setiap ada data baru
    try { buatRingkasan(); } catch (err) { console.error('ringkasan gagal: ' + err); }
    return balas_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// Untuk uji cepat: buka URL aplikasi web di browser, harus tampil {"ok":true,...}
function doGet() {
  return balas_({ ok: true, pesan: 'Detektif Alam aktif' });
}

// Satu baris per pemain; jika id sudah ada, hanya memperbarui waktu terakhir aktif
function daftar_(p, sekarang) {
  const sh = ambilLembar_('Pemain');
  const temu = sh.createTextFinder(p.id_pemain).matchEntireCell(true).findNext();
  if (temu && temu.getColumn() === 2) {
    const baris = temu.getRow();
    sh.getRange(baris, 3, 1, 3).setValues([[p.nama, p.kelas, p.sekolah]]);
    sh.getRange(baris, 6).setValue(sekarang);
  } else {
    sh.appendRow([sekarang, p.id_pemain, p.nama, p.kelas, p.sekolah, sekarang]);
  }
}

// uid mencegah baris ganda jika game mengirim ulang data yang sama
function tambah_(namaLembar, uid, baris) {
  const sh = ambilLembar_(namaLembar);
  if (uid && sh.createTextFinder(uid).matchEntireCell(true).findNext()) { return; }
  sh.appendRow(baris);
}

function balas_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Rekap bintang terbaik tiap pemain per level (rumus, ikut berubah saat data masuk)
function buatRingkasan() {
  siapkan();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName('Ringkasan') || ss.insertSheet('Ringkasan');
  sh.clear();
  sh.appendRow(['id_pemain', 'nama', 'kelas', 'sekolah', 'level_1', 'level_2', 'level_3', 'level_4', 'level_5', 'total_bintang', 'level_selesai', 'bintang_ular']);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, 12).setFontWeight('bold');
  const pm = ss.getSheetByName('Pemain');
  const n = pm.getLastRow() - 1;
  if (n < 1) { return; }
  const data = pm.getRange(2, 1, n, 6).getValues();
  const baris = data.map(function (r, i) {
    const b = i + 2;
    const f = [r[1], r[2], r[3], r[4]];
    for (let L = 1; L <= 5; L++) {
      f.push('=IFERROR(MAXIFS(Hasil!$J:$J,Hasil!$C:$C,$A' + b + ',Hasil!$G:$G,' + L + '),0)');
    }
    f.push('=SUM(E' + b + ':I' + b + ')');
    f.push('=COUNTIF(E' + b + ':I' + b + ',">0")');
    const ular = [];
    for (let L = 1; L <= 5; L++) {
      ular.push('IFERROR(MAXIFS(Ular!$H:$H,Ular!$C:$C,$A' + b + ',Ular!$G:$G,' + L + '),0)');
    }
    f.push('=' + ular.join('+'));
    return f;
  });
  sh.getRange(2, 1, baris.length, 12).setValues(baris);
}

// UJI DARI EDITOR: pilih fungsi "uji" lalu Jalankan. Jika Sheets terisi satu baris di
// lembar Pemain dan Hasil, berarti script sudah benar dan masalahnya ada di URL atau pengiriman dari game.
function uji() {
  doPost({ parameter: { kunci: KUNCI, aksi: 'daftar', id_pemain: 'UJI1', nama: 'Uji Coba', kelas: '5A', sekolah: 'SDN Uji' } });
  doPost({ parameter: { kunci: KUNCI, aksi: 'hasil', uid: 'uji-' + Date.now(), id_pemain: 'UJI1', nama: 'Uji Coba', kelas: '5A', sekolah: 'SDN Uji',
    level: '1', skor_papan: '80', benar: '4', bintang: '3', ending: 'baik', petunjuk: '5' } });
  doPost({ parameter: { kunci: KUNCI, aksi: 'ular', uid: 'uji-ular-' + Date.now(), id_pemain: 'UJI1', nama: 'Uji Coba', kelas: '5A', sekolah: 'SDN Uji',
    level: '1', bintang: '2', hasil: 'menang', dari_kuis: 'ya' } });
  doPost({ parameter: { kunci: KUNCI, aksi: 'medali', uid: 'uji-medali-' + Date.now(), id_pemain: 'UJI1', nama: 'Uji Coba', kelas: '5A', sekolah: 'SDN Uji',
    level: '1', medali: 'Medali Sawah Perak', rekor: 'Medali Sawah Perak', benar: '4', skor_papan: '80', menang_ular: 'ya', lencana_baru: '' } });
}
