/* ============================================================
   DETEKTIF ALAM - logika game (versi web)
   Dipindahkan dari kode ActionScript 3.0 (scene "Menu", frame 1, layer "Aksi")
   + tambahan: sistem MEDALI (lihat bagian "MEDALI" di bawah).
   ============================================================ */
function mulaiGame(root, stage) {
"use strict";
const { Event, MouseEvent, KeyboardEvent, TimerEvent, IOErrorEvent, DisplayObject, DisplayObjectContainer, Shape, Sprite, MovieClip,
	StaticText, TextField, TextFormat, TextFieldType, TextFieldAutoSize, Graphics, Rectangle, GlowFilter, Timer, getTimer,
	Sound, SoundChannel, SoundTransform, URLRequest, URLRequestMethod, URLVariables, SharedObject, sendToURL, navigateToURL,
	fscommand, getDefinitionByName } = FlashWeb;
function int(v) { return (typeof v === "string") ? (parseInt(v, 10) || 0) : (v | 0); }
// ============================================================
// DETEKTIF ALAM - kode inti (ActionScript 3.0) - VERSI 2: animasi, maskot Hoo, interaksi tambahan
// Letak: scene "Menu", frame 1, layer "Aksi".
// Semua tampilan (tombol, makhluk, slot, kartu) ada di STAGE dan LIBRARY.
// Kode ini hanya mengatur perilaku: klik, drag, nilai, simpan data.
// Nama instance di stage: btnXxx, obj0.., slot0.., chip0.., opsi0.., lvl0..
// ============================================================

root.stop();

// ---------- tahap pengembangan ----------
// 1 Menu, 2 +Petunjuk, 3 +Identitas, 4 +Peta, 5 +Level1, 6 +Level2, 7 +Level3, 8 +Level4, 9 +Level5, 10 +Akhir (selesai)
var TAHAP = 11;

function jumlahLevelSiap() {
	return Math.max(0, Math.min(5, TAHAP - 4));
}

// ---------- Google Sheets ----------
// 1) Pasang Kode.gs di Google Apps Script (lihat petunjuk di file itu)
// 2) Tempel URL Web App (berakhiran /exec) di bawah ini
// 3) KUNCI harus sama dengan KUNCI di Kode.gs
var URL_SHEETS = "https://script.google.com/macros/s/AKfycbx4TqPAquVp23vkiAkKABR0UwFm6LceTkP6Zee921E46VIuS_ZY1kwBjSeDhDlqsZQg/exec";
var TAMPIL_STATUS = true;   // true = peta menampilkan peringatan jika URL_SHEETS masih kosong
var KUNCI = "ganti-dengan-kata-kunci";

// ---------- penyimpanan ----------
var lagu = SharedObject.getLocal("detektifAlam");
if (lagu.data.bintang == undefined) {
	setelAwal();
}
if (lagu.data.ular == undefined) {
	lagu.data.ular = [0, 0, 0, 0, 0];
}
if (lagu.data.medali == undefined) {
	lagu.data.medali = [0, 0, 0, 0, 0];   // MEDALI: 0 belum, 1 perunggu, 2 perak, 3 emas
	lagu.data.lencana = {};
	lagu.flush();
}
function setelAwal() {
	lagu.data.medali = [0, 0, 0, 0, 0];
	lagu.data.lencana = {};
	lagu.data.ular = [0, 0, 0, 0, 0];
	lagu.data.bintang = [0, 0, 0, 0, 0];
	lagu.data.skor = [0, 0, 0, 0, 0];
	lagu.data.petunjuk = {};
	lagu.data.ending = {};
	lagu.flush();
}

// ---------- kirim data ke Google Sheets ----------
function acak() {
	return new Date().getTime().toString(36) + Math.floor(Math.random() * 1679616).toString(36);
}

// data dasar: aksi + identitas pemain
function dasar(aksi) {
	var id = lagu.data.identitas;
	return { aksi: aksi, uid: acak(), id_pemain: id.id, nama: id.nama, kelas: id.kelas, sekolah: id.sekolah };
}

// kirim lewat POST dengan sendToURL: tidak butuh izin crossdomain dan tidak menunggu balasan.
// (URLLoader akan diblokir Flash Player karena script.google.com tidak punya crossdomain.xml)
// Cek hasilnya di Google Sheets, atau lihat panel Output Animate (trace).
function kirimData(data) {
	if (URL_SHEETS == "") {
		console.log("[Sheets] URL_SHEETS masih kosong, data tidak dikirim: " + data.aksi);
		return;
	}
	var v = new URLVariables();
	for (var k in data) {
		v[k] = data[k];
	}
	v.kunci = KUNCI;
	var req = new URLRequest(URL_SHEETS);
	req.method = URLRequestMethod.POST;
	req.data = v;
	try {
		sendToURL(req);
		console.log("[Sheets] terkirim: " + data.aksi);
	} catch (e) {
		console.log("[Sheets] gagal kirim: " + e.message);
	}
}

// ---------- status permainan ----------
var levelAktif = 0;       // 0 sampai 4
var hasilBenar = false;
var layar = null;             // = instance "wadah" di frame yang sedang tampil

// ---------- data singkat (isi teks lengkap ada di stage dan Library) ----------
// n = nama makhluk urut rantai, benar = nomor jawaban benar untuk 5 soal kuis
var DATA = [{"n": ["Padi", "Belalang", "Katak", "Ular", "Elang"], "peran": ["Produsen", "Konsumen 1", "Konsumen 2", "Konsumen 3", "Konsumen puncak"], "fakta": ["Padi membuat makanan sendiri dengan bantuan sinar matahari.", "Belalang memakan daun padi.", "Katak memakan belalang.", "Ular memangsa katak.", "Elang memangsa ular."], "jalur": [[0, 1, 2, 3, 4]], "benar": [0, 1, 2, 0, 1]}, {"n": ["Daun", "Rusa", "Harimau", "Jamur"], "peran": ["Produsen", "Konsumen 1", "Konsumen puncak", "Pengurai"], "fakta": ["Daun pohon membuat makanan dari sinar matahari.", "Rusa memakan daun dan tunas.", "Harimau memangsa rusa.", "Jamur menguraikan sisa makhluk mati menjadi zat hara untuk tanah."], "jalur": [[0, 1, 2, 3]], "benar": [1, 0, 2, 3, 1]}, {"n": ["Fitoplankton", "Zooplankton", "Ikan sarden", "Ikan tuna", "Hiu"], "peran": ["Produsen", "Konsumen 1", "Konsumen 2", "Konsumen 3", "Konsumen puncak"], "fakta": ["Fitoplankton adalah tumbuhan kecil yang membuat makanan dari cahaya.", "Zooplankton memakan fitoplankton.", "Ikan sarden memakan zooplankton.", "Ikan tuna memangsa ikan sarden.", "Hiu memangsa ikan tuna."], "jalur": [[0, 1, 2, 3, 4]], "benar": [0, 2, 1, 2, 0]}, {"n": ["Rumput", "Zebra", "Singa", "Belalang", "Kadal", "Burung sekretaris"], "peran": ["Produsen", "Konsumen 1", "Konsumen 2", "Konsumen 1", "Konsumen 2", "Konsumen 3"], "fakta": ["Rumput menjadi makanan zebra dan belalang. Dua rantai bertemu di sini.", "Zebra memakan rumput savana.", "Singa memangsa zebra.", "Belalang memakan daun rumput.", "Kadal memakan belalang.", "Burung sekretaris memangsa kadal."], "jalur": [[0, 1, 2], [0, 3, 4, 5]], "benar": [1, 2, 1, 2, 0]}, {"n": ["Alga es", "Krill", "Ikan kecil", "Pinguin", "Anjing laut"], "peran": ["Produsen", "Konsumen 1", "Konsumen 2", "Konsumen 3", "Konsumen puncak"], "fakta": ["Alga tumbuh di bawah es dan membuat makanan dari cahaya.", "Krill (hewan kecil mirip udang) memakan alga es.", "Ikan kecil memakan krill.", "Pinguin memangsa ikan kecil.", "Anjing laut macan tutul memangsa pinguin."], "jalur": [[0, 1, 2, 3, 4]], "benar": [1, 0, 2, 3, 0]}];


// ============================================================
// SUARA - musik latar, efek klik, suara makhluk, dan pengaturan volume
// File mp3 ada di folder "suara" di samping file .fla / .swf (nama: klik.mp3, h_katak.mp3, bgm_sawah.mp3, dst).
// Jika file tidak ditemukan, game tetap jalan tanpa suara itu (lihat panel Output).
// ============================================================
var FOLDER_SUARA = "suara/";
var JALUR_SUARA = [FOLDER_SUARA, "../" + FOLDER_SUARA, "../../" + FOLDER_SUARA];   // dicoba berurutan sampai file ketemu
var suaraGagalDiberitahu = false;
var suaraMuat = null;           // nama -> Sound (hanya dibuat sekali, tidak ikut di-reset)
var penangan = null;            // instance -> fungsi klik (agar tidak dipasang berulang)
var sorotan = null;             // instance yang sudah punya efek sorot saat kursor di atasnya
var salurMusik = null;
var musikSaatIni = null;
var volMusik = 0;
var volEfek = 0;
var bisu = false;
if (suaraMuat == null) {
	suaraMuat = new Map();
}
if (penangan == null) {
	penangan = new Map();
}
if (sorotan == null) {
	sorotan = new Map();
}
if (lagu.data.suara == undefined) {
	lagu.data.suara = { musik: 0.5, efek: 0.8, bisu: false };
	lagu.flush();
}
volMusik = lagu.data.suara.musik;
volEfek = lagu.data.suara.efek;
bisu = lagu.data.suara.bisu;

function simpanSuara() {
	lagu.data.suara = { musik: volMusik, efek: volEfek, bisu: bisu };
	lagu.flush();
}

function muatSuara(nama) {
	var s = suaraMuat[nama];
	if (s == null) {
		s = buatSuara(nama, 0);
		suaraMuat[nama] = s;
	}
	return s;
}

// memuat nama.mp3 dari JALUR_SUARA[urut]; kalau gagal, coba folder berikutnya
function buatSuara(nama, urut) {
	var s = new Sound();
	s.addEventListener(IOErrorEvent.IO_ERROR, function (e) {
		if (urut + 1 < JALUR_SUARA.length) {
			suaraMuat[nama] = buatSuara(nama, urut + 1);
			if (nama == musikSaatIni) {
				// musik yang gagal dimuat dimulai lagi dari folder berikutnya
				salurMusik = null;
				musikSaatIni = "";
				musik(nama);
			}
		} else {
			console.log("[Suara] file tidak ditemukan: " + nama + ".mp3 (folder yang dicoba: " + JALUR_SUARA.join(", ") + ")");
			if (!suaraGagalDiberitahu) {
				suaraGagalDiberitahu = true;
				maskotBicara("Aku tidak menemukan file suara. Letakkan folder \"suara\" di samping file .fla atau .swf ya.", "sedih");
			}
		}
	});
	try {
		s.load(new URLRequest(JALUR_SUARA[urut] + nama + ".mp3"));
	} catch (err) {
		console.log("[Suara] gagal memuat " + nama + ": " + err.message);
	}
	return s;
}

// efek suara sekali putar
function mainkan(nama, keras = 1) {
	if (bisu || volEfek <= 0) {
		return;
	}
	try {
		muatSuara(nama).play(0, 1, new SoundTransform(Math.min(1, volEfek * keras)));
	} catch (err) {
		console.log("[Suara] gagal memutar " + nama + ": " + err.message);
	}
}

function terapkanVolume() {
	if (salurMusik != null) {
		salurMusik.soundTransform = new SoundTransform(bisu ? 0 : volMusik);
	}
}

// musik latar berulang; musik yang sama tidak dimulai ulang saat pindah scene
function musik(nama) {
	if (nama == musikSaatIni && salurMusik != null) {
		return;
	}
	if (salurMusik != null) {
		salurMusik.stop();
		salurMusik = null;
	}
	musikSaatIni = nama;
	try {
		salurMusik = muatSuara(nama).play(0, 9999, new SoundTransform(bisu ? 0 : volMusik));
	} catch (err) {
		console.log("[Suara] gagal memutar musik " + nama + ": " + err.message);
	}
}

function namaSuara(makhluk) {
	return "h_" + makhluk.toLowerCase().split(" ").join("_");
}

// dipanggil setiap scene dibangun: pilih musik sesuai tempat, pasang tombol suara
function suasanaScene() {
	var nm = root.currentScene.name;
	var m = "bgm_menu";
	var daftar = ["bgm_sawah", "bgm_hutan", "bgm_laut", "bgm_savana", "bgm_kutub"];
	var no = -1;
	if (nm.indexOf("Level") == 0) {
		no = int(nm.substr(5)) - 1;
	} else if (nm == "Ular" && root.currentFrameLabel != null && root.currentFrameLabel.indexOf("main") == 0) {
		no = int(root.currentFrameLabel.substr(4));
	}
	if (no >= 0 && no < 5) {
		m = daftar[no];
	}
	musik(m);
	pasangSuara();
}

function muatAwal() {
	var wajib = ["klik", "pop", "snap", "kartu", "benar", "salah", "selesai", "menang", "kalah"];
	for (var i = 0; i < wajib.length; i++) {
		muatSuara(wajib[i]);
	}
}

// ---------- tombol suara (btnSuara) dan panel pengaturan ----------
var panelSuara = null;
var trkMusik = null;
var trkEfek = null;
var sprMusik = null;
var sprEfek = null;
var tfMusik = null;
var tfEfek = null;
var tfStatus = null;
var trkAktif = null;
var geserEfek = false;
var LEBAR_JALUR = 400;

function pasangSuara() {
	var m = root.getChildByName("btnSuara");
	if (m == null) {
		return;
	}
	m.buttonMode = true;
	m.mouseChildren = false;
	animHover(m, 1.12);
	m.removeEventListener(MouseEvent.CLICK, klikSuara);
	m.addEventListener(MouseEvent.CLICK, klikSuara);
	segarkanIkon();
}

function segarkanIkon() {
	var m = root.getChildByName("btnSuara");
	if (m == null) {
		return;
	}
	var g = m.getChildByName("garis");
	if (g != null) {
		g.visible = bisu;
	}
}

function klikSuara(e) {
	mainkan("klik");
	bukaPanelSuara();
}

function bukaPanelSuara() {
	if (layar == null || (panelSuara != null && panelSuara.parent != null)) {
		return;
	}
	var modal = new Sprite();
	modal.graphics.beginFill(0x000000, 0.55);
	modal.graphics.drawRect(0, 0, 1280, 720);
	modal.graphics.endFill();
	layar.addChild(modal);
	panelSuara = modal;

	var Kelas = getDefinitionByName("Panel_Suara");
	var grup = new Kelas();
	grup.x = 640;
	grup.y = 360;
	modal.addChild(grup);

	trkMusik = grup.getChildByName("trackMusik");
	trkEfek = grup.getChildByName("trackEfek");
	sprMusik = new Sprite();
	sprEfek = new Sprite();
	sprMusik.mouseEnabled = false;
	sprEfek.mouseEnabled = false;
	grup.addChild(sprMusik);
	grup.addChild(sprEfek);
	tfMusik = teks(grup, "", 22, 0x1E2B22, 225, -88, 90, true);
	tfEfek = teks(grup, "", 22, 0x1E2B22, 225, 2, 90, true);
	tfStatus = teks(grup, "", 22, 0xA8650B, -330, 158, 660, true, "center");

	pasangJalur(trkMusik, false);
	pasangJalur(trkEfek, true);
	var bb = grup.getChildByName("btnBisu");
	if (bb != null) {
		bb.buttonMode = true;
		bb.mouseChildren = false;
		bb.addEventListener(MouseEvent.CLICK, function (e) {
			bisu = !bisu;
			mainkan("klik");
			ubahSuara();
		});
	}
	var tp = grup.getChildByName("btnTutup");
	if (tp != null) {
		tp.buttonMode = true;
		tp.mouseChildren = false;
		tp.addEventListener(MouseEvent.CLICK, function (e) {
			mainkan("klik");
			if (modal.parent != null) {
				modal.parent.removeChild(modal);
			}
		});
	}
	gambarSuara();
}

function pasangJalur(trk, efek) {
	if (trk == null) {
		return;
	}
	trk.buttonMode = true;
	trk.addEventListener(MouseEvent.MOUSE_DOWN, function (e) {
		trkAktif = trk;
		geserEfek = efek;
		aturDariMouse();
		stage.addEventListener(MouseEvent.MOUSE_MOVE, geserMouse);
		stage.addEventListener(MouseEvent.MOUSE_UP, lepasMouse);
	});
}

function aturDariMouse() {
	if (trkAktif == null) {
		return;
	}
	var v = trkAktif.mouseX / LEBAR_JALUR;
	v = Math.max(0, Math.min(1, v));
	v = Math.round(v * 20) / 20;
	if (geserEfek) {
		volEfek = v;
	} else {
		volMusik = v;
	}
	if (v > 0) {
		bisu = false;
	}
	ubahSuara();
}

function geserMouse(e) {
	aturDariMouse();
}

function lepasMouse(e) {
	stage.removeEventListener(MouseEvent.MOUSE_MOVE, geserMouse);
	stage.removeEventListener(MouseEvent.MOUSE_UP, lepasMouse);
	trkAktif = null;
	if (geserEfek) {
		mainkan("klik");
	}
}

function ubahSuara() {
	terapkanVolume();
	simpanSuara();
	segarkanIkon();
	gambarSuara();
}

function gambarIsi(spr, trk, v) {
	if (spr == null || trk == null) {
		return;
	}
	spr.graphics.clear();
	spr.graphics.beginFill(bisu ? 0x9AA59C : 0x2E7D32);
	spr.graphics.drawRect(trk.x, trk.y, LEBAR_JALUR * v, 28);
	spr.graphics.endFill();
	spr.graphics.beginFill(bisu ? 0x7C877E : 0xE8A317);
	spr.graphics.drawCircle(trk.x + LEBAR_JALUR * v, trk.y + 14, 17);
	spr.graphics.endFill();
}

function gambarSuara() {
	if (panelSuara == null || panelSuara.parent == null) {
		return;
	}
	gambarIsi(sprMusik, trkMusik, volMusik);
	gambarIsi(sprEfek, trkEfek, volEfek);
	tfMusik.text = Math.round(volMusik * 100) + "%";
	tfEfek.text = Math.round(volEfek * 100) + "%";
	tfStatus.text = bisu ? "Suara: MATI (dibisukan)" : "Suara: HIDUP";
}

// ---------- alat bantu ----------
// "wadah" = objek kosong di stage (layer Wadah) tempat teks angka dan kartu dibuat lewat kode.
// Karena wadah milik timeline, isinya otomatis hilang saat frame/scene berganti.
// transisi halus: layar muncul pelan-pelan setiap kali pindah frame
function naikFade(e) {
	// transisi antar layar: muncul perlahan sambil sedikit zoom-out
	root.alpha += 0.16;
	var p = Math.min(1, (root.alpha - 0.25) / 0.75);
	var sk = 1.04 - 0.04 * easeKeluar(p);
	root.scaleX = sk;
	root.scaleY = sk;
	root.x = 640 * (1 - sk);
	root.y = 360 * (1 - sk);
	if (root.alpha >= 1) {
		root.alpha = 1;
		root.scaleX = 1;
		root.scaleY = 1;
		root.x = 0;
		root.y = 0;
		root.removeEventListener(Event.ENTER_FRAME, naikFade);
	}
}

function bersihkan(simpanChip = false) {
	root.alpha = 0.25;
	root.removeEventListener(Event.ENTER_FRAME, naikFade);
	root.addEventListener(Event.ENTER_FRAME, naikFade);
	hentiUlar();
	animReset();
	suasanaScene();
	// buang sisa petunjuk drag dari frame sebelumnya (jika ada)
	if (!simpanChip) {
		for (var i = root.numChildren - 1; i >= 0; i--) {
			var anak = root.getChildAt(i);
			if (anak.name != null && anak.name.indexOf("chip") == 0) {
				root.removeChild(anak);
			}
		}
	}
	var w = root.getChildByName("wadah");
	if (w == null) {
		w = new Sprite();      // cadangan jika instance wadah tidak ada di stage
		w.name = "wadah";
		root.addChild(w);
	}
	while (w.numChildren > 0) {
		w.removeChildAt(0);
	}
	layar = w;
	jadwalMasuk();
}

// pindah frame di dalam scene Level yang sedang tampil, memakai nomor frame + nama scene
// (label sama dipakai di kelima scene Level, jadi nomor frame lebih aman daripada label saja)
// 1 selidiki, 2 papan, 3 sampai 7 soal1 sampai soal5, 8 endingBaik, 9 endingBuruk
function ke(nomor) {
	root.gotoAndStop(nomor, root.currentScene.name);
}

// level aktif diambil dari nama scene (Level1 sampai Level5)
function tentukanLevel() {
	var n = int(root.currentScene.name.substr(5)) - 1;
	if (n >= 0 && n <= 4) {
		levelAktif = n;
	}
}

// pengaman: jangan membangun layar jika playhead sudah pindah scene
function sesuai(adegan) {
	return root.currentScene.name.indexOf(adegan) == 0;
}

function teks(induk, isi, ukuran, warna, x, y, lebar, tebal = false, rata = "left") {
	var tf = new TextField();
	var fm = new TextFormat("Calibri", ukuran, warna, tebal);
	fm.align = rata;
	tf.defaultTextFormat = fm;
	tf.multiline = true;
	tf.wordWrap = true;
	tf.selectable = false;
	tf.mouseEnabled = false;
	tf.width = lebar;
	tf.text = isi;
	tf.x = x;
	tf.y = y;
	tf.height = tf.textHeight + 6;
	induk.addChild(tf);
	return tf;
}

// menghubungkan instance di stage (berdasarkan nama) dengan aksi klik
function sambung(nama, aksi, bunyi = "klik") {
	var m = root.getChildByName(nama);
	if (m == null) {
		return null;
	}
	m.buttonMode = true;
	m.mouseChildren = false;
	animHover(m, (nama.indexOf("opsi") == 0) ? 1.03 : ((nama.indexOf("obj") == 0) ? 1.1 : 1.06));
	// instance yang sama bisa dipakai ulang antar frame: lepas pendengar lama dulu agar klik tidak terhitung dua kali
	var lama = penangan.get(m);
	if (lama != null) {
		m.removeEventListener(MouseEvent.CLICK, lama);
	}
	// sorot putih saat kursor di atas tombol (hanya sekali dipasang per tombol)
	if ((nama.indexOf("btn") == 0 || nama.indexOf("lvl") == 0) && !sorotan.has(m)) {
		sorotan.set(m, true);
		m.addEventListener(MouseEvent.ROLL_OVER, function (e) { m.filters = [new GlowFilter(0xFFFFFF, 0.95, 14, 14, 2, 2)]; });
		m.addEventListener(MouseEvent.ROLL_OUT, function (e) { m.filters = []; });
	}
	var baru = function (e) {
		if (bunyi != "") {
			mainkan(bunyi);
		}
		aksi();
	};
	penangan.set(m, baru);
	m.addEventListener(MouseEvent.CLICK, baru);
	return m;
}

function pesan(isi) {
	var tf = teks(layar, isi, 24, 0xE8A317, 0, 650, 1280, true, "center");
	var tm = new Timer(1800, 1);
	tm.addEventListener(TimerEvent.TIMER_COMPLETE, function (e) {
		if (tf.parent != null) {
			tf.parent.removeChild(tf);
		}
	});
	tm.start();
}

function keMenuPeta() {
	if (TAHAP < 4) {
		pesan("Scene Peta belum dibuat (tahap 4)");
		return;
	}
	root.gotoAndStop(1, "Peta");
}


// ============================================================
// GAME ULAR: ular memakan makhluk hidup sesuai urutan rantai makanan
// frame di scene Ular: 1 pilih, 2 sampai 6 main (satu per habitat), 7 hasil
// ============================================================
var ularLevel = 0;
var dariKuis = false;      // true jika Game Rantai dibuka otomatis setelah kuis
var ULAR_UK = 40;
var ULAR_KOL = 18;
var ULAR_BAR = 13;
var ULAR_X = 60;
var ULAR_Y = 130;
var ularBadan = null;
var ularDx = 1;
var ularDy = 0;
var ularDxBaru = 1;
var ularDyBaru = 0;
var ularMakanan = null;
var ularGfx = null;
var ularLapisMakanan = null;
var ularTimer = null;
var ularJalan = false;
var ularSelesai = false;
var ularMenang = false;
var ularNyawa = 3;
var ularLangkah = 0;
var ularJalurHidup = null;
var ularDimakan = null;
// SARAN EVALUASI: tingkat kesulitan Game Rantai (0 Mudah, 1 Sedang, 2 Sulit)
var ularKesulitan = 0;
var ULAR_KECEPATAN = [380, 280, 210];     // milidetik per langkah (makin kecil makin cepat)
var ULAR_NAMA = ["Mudah", "Sedang", "Sulit"];
var ularTombolKes = null;
// REVISI DOSEN: pemain menjadi setiap hewan dalam rantai makanan
var ularRonde = 0;          // rantai ke-berapa (Savana punya dua rantai)
var ularKepala = null;      // gambar hewan yang sedang dimainkan (kepala ular)
var ULAR_WARNA = [0x8BC34A, 0x26A69A, 0x5C6BC0, 0xAB47BC, 0xEF6C00, 0xD84315];
var tfUDimakan = null;
var tfUNyawa = null;
var tfUFakta = null;
var tfUInfo = null;

function bangunUlarPilih() {
	if (!sesuai("Ular")) {
		return;
	}
	root.stop();
	bersihkan();
	dariKuis = false;
	teks(layar, "Pilih habitat untuk dimainkan", 32, 0xFFFFFF, 0, 130, 1280, true, "center");
	teks(layar, "Kamu menjadi hewan di rantai makanan. Kejar mangsamu dengan tombol panah, lalu berubah menjadi pemangsa berikutnya.", 22, 0xFFFFFF, 190, 180, 900, false, "center");
	for (var i = 0; i < 5; i++) {
		pasangHabitat(i);
	}
	sambung("btnPeta", keMenuPeta);
}

function pasangHabitat(i) {
	var m = root.getChildByName("btnH" + i);
	if (m == null) {
		return;
	}
	var terbuka = (i == 0) || (lagu.data.bintang[i - 1] > 0);
	var info = terbuka ? ("Bintang game: " + lagu.data.ular[i] + " dari 3") : "Terkunci, selesaikan level sebelumnya";
	teks(layar, info, 20, 0xFFFFFF, m.x + 260, m.y + 16, 480, true);
	if (terbuka) {
		sambung("btnH" + i, function () { ke(2 + i); });
	} else {
		m.alpha = 0.45;
	}
}

// ------------------------------------------------------------
// REVISI DOSEN (v2): pemain menjadi hewan dalam rantai makanan dan MENGEJAR mangsanya di arena.
// Tahap 1: jadi pemakan produsen, arena hanya berisi produsen. Setelah semua mangsa habis, pemain
// berubah menjadi pemangsa berikutnya dan arena berisi hewan yang tadi dimainkan (bergerak menghindar).
// Gaya gerak mengikuti hewan aslinya: lompat, merayap/meliuk, terbang, berlari, berenang.
// ------------------------------------------------------------
var ULAR_AW = 720;          // lebar dan tinggi arena (piksel)
var ULAR_AH = 520;
var ULAR_PARAM = [
	{ jumlah: 3, waktu: 60, jalan: 1.3, lari: 2.1, sadar: 150 },     // Mudah
	{ jumlah: 4, waktu: 50, jalan: 2.0, lari: 3.2, sadar: 190 },     // Sedang
	{ jumlah: 5, waktu: 40, jalan: 2.6, lari: 4.0, sadar: 220 }      // Sulit
];
var ULAR_KECEPATAN_PEMAIN = 6;
var ularPemain = null;      // { x, y, gaya, fase, mc }
var ularArahTahan = { kiri: false, kanan: false, atas: false, bawah: false };
var ularPtrAktif = false;
var ularSisaWaktu = 0;
var ularInfoDetik = -1;
var ularInfoTeks = "";
var ularSorotAktif = false;

// gaya gerak tiap hewan
function gayaHewan(nama, peran) {
	if (peran == "Produsen") { return (nama == "Fitoplankton") ? "hanyut" : "diam"; }
	if (nama == "Belalang" || nama == "Katak") { return "lompat"; }
	if (nama == "Ular" || nama == "Kadal") { return "ular"; }
	if (nama == "Elang") { return "terbang"; }
	if (nama == "Jamur") { return "merayap"; }
	if (nama == "Zooplankton" || nama == "Krill" || nama == "Ikan sarden" || nama == "Ikan tuna" || nama == "Hiu" || nama == "Ikan kecil" || nama == "Anjing laut") { return "renang"; }
	return "lari";      // rusa, harimau, zebra, singa, burung sekretaris, pinguin
}
var GAYA_FAKTOR = { lompat: 1.0, ular: 0.95, terbang: 1.15, merayap: 0.85, renang: 1.0, lari: 1.1, hanyut: 0.4, diam: 0 };
var GAYA_LAJU = { lompat: 0.30, ular: 0.22, terbang: 0.20, merayap: 0.12, renang: 0.14, lari: 0.34, hanyut: 0.06, diam: 0.05 };

function hentiUlar() {
	if (ularTimer != null) {
		ularTimer.stop();
		ularTimer.removeEventListener(TimerEvent.TIMER, langkahUlar);
	}
	if (stage != null) {
		stage.removeEventListener(KeyboardEvent.KEY_DOWN, tekanUlar);
		stage.removeEventListener(KeyboardEvent.KEY_UP, lepasUlar);
		stage.removeEventListener(MouseEvent.MOUSE_UP, lepasPtrUlar);
	}
	ularArahTahan = { kiri: false, kanan: false, atas: false, bawah: false };
	ularPtrAktif = false;
	ularJalan = false;
}

function bangunUlarMain() {
	if (!sesuai("Ular")) {
		return;
	}
	root.stop();
	bersihkan();
	ularLevel = int(root.currentFrameLabel.substr(4));
	// arena permainan
	var papan = new Sprite();
	papan.graphics.beginFill(0x000000, 0.5);
	papan.graphics.drawRect(ULAR_X - 8, ULAR_Y - 8, ULAR_AW + 16, ULAR_AH + 16);
	papan.graphics.endFill();
	for (var gx = 0; gx < ULAR_KOL; gx++) {
		for (var gy = 0; gy < ULAR_BAR; gy++) {
			if ((gx + gy) % 2 == 0) {
				papan.graphics.beginFill(0xFFFFFF, 0.07);
				papan.graphics.drawRect(ULAR_X + gx * ULAR_UK, ULAR_Y + gy * ULAR_UK, ULAR_UK, ULAR_UK);
				papan.graphics.endFill();
			}
		}
	}
	papan.graphics.lineStyle(3, 0xFFFFFF, 0.5);
	papan.graphics.drawRoundRect(ULAR_X - 2, ULAR_Y - 2, ULAR_AW + 4, ULAR_AH + 4, 10, 10);
	// sentuhan/geser di arena menggerakkan hewan ke arah jari atau kursor
	papan.addEventListener(MouseEvent.MOUSE_DOWN, function (e) { ularPtrAktif = true; mulaiJalanUlar(); });
	layar.addChild(papan);
	ularGfx = new Sprite();
	ularGfx.mouseEnabled = false;
	ularGfx.mouseChildren = false;
	layar.addChild(ularGfx);
	ularLapisMakanan = new Sprite();
	ularLapisMakanan.mouseEnabled = false;
	ularLapisMakanan.mouseChildren = false;
	layar.addChild(ularLapisMakanan);
	ularKepala = null;
	// panel keterangan
	var hud = new Sprite();
	hud.graphics.beginFill(0x000000, 0.6);
	hud.graphics.drawRect(800, 122, 430, 528);
	hud.graphics.endFill();
	layar.addChild(hud);
	teks(layar, "Jadilah rantai makanan!", 26, 0xE8A317, 820, 132, 390, true);
	teks(layar, (dariKuis ? "Bonus setelah kuis! " : "") + "Kejar dan tangkap semua mangsamu. Setelah itu kamu berubah menjadi pemangsa berikutnya.", 18, 0xFFFFFF, 820, 168, 390);
	tfUDimakan = teks(layar, "", 20, 0xFFFFFF, 820, 232, 390, true);
	tfUNyawa = teks(layar, "", 24, 0xFFFFFF, 820, 385, 390, true);
	tfUFakta = teks(layar, "", 20, 0xFFF3B0, 820, 425, 390);
	tfUInfo = teks(layar, "", 20, 0xE8A317, 820, 530, 390, true);
	tfUDimakan.autoSize = "left";
	tfUFakta.autoSize = "left";
	tfUInfo.autoSize = "left";
	// tombol arah di layar (tahan untuk bergerak), selain tombol panah/WASD di keyboard
	buatArah("◀", 880, "kiri");
	buatArah("▲", 950, "atas");
	buatArah("▼", 1020, "bawah");
	buatArah("▶", 1090, "kanan");
	var tombolPilih = root.getChildByName("btnPilih");
	if (tombolPilih != null) {
		tombolPilih.visible = !dariKuis;
	}
	sambung("btnPilih", function () { ke(1); });
	buatPilihKesulitan();
	mulaiUlar();
	stage.addEventListener(KeyboardEvent.KEY_DOWN, tekanUlar);
	stage.addEventListener(KeyboardEvent.KEY_UP, lepasUlar);
	stage.addEventListener(MouseEvent.MOUSE_UP, lepasPtrUlar);
	stage.focus = stage;
}

// pilihan tingkat kesulitan di bawah arena: Mudah (mangsa sedikit, lambat, waktu lama) sampai Sulit
function buatPilihKesulitan() {
	ularTombolKes = [];
	teks(layar, "Tingkat:", 20, 0xFFFFFF, ULAR_X, 676, 100, true);
	for (var k = 0; k < 3; k++) {
		var b = new Sprite();
		b.x = ULAR_X + 100 + k * 130;
		b.y = 668;
		b.buttonMode = true;
		b.mouseChildren = false;
		var t = teks(b, ULAR_NAMA[k], 20, 0x1E2B22, 0, 7, 118, true, "center");
		t.mouseEnabled = false;
		(function (kk) {
			b.addEventListener(MouseEvent.CLICK, function (e) { pilihKesulitan(kk); });
		})(k);
		layar.addChild(b);
		ularTombolKes.push(b);
	}
	if (dariKuis) {
		// jalan keluar bagi siswa yang tidak ingin bermain Game Rantai (waktu belajar terbatas)
		var lw = new Sprite();
		lw.x = 640;
		lw.y = 668;
		lw.buttonMode = true;
		lw.mouseChildren = false;
		lw.graphics.beginFill(0xFFFFFF, 0.9);
		lw.graphics.drawRoundRect(0, 0, 150, 36, 10, 10);
		lw.graphics.endFill();
		var tl = teks(lw, "Lewati game", 20, 0x1E2B22, 0, 5, 150, true, "center");
		tl.mouseEnabled = false;
		lw.addEventListener(MouseEvent.CLICK, function (e) {
			mainkan("klik");
			hentiUlar();
			ularMenang = false;
			dariKuis = false;
			root.gotoAndStop(hasilBenar ? 8 : 9, "Level" + (ularLevel + 1));
		});
		layar.addChild(lw);
	}
	warnaiKesulitan();
}

function warnaiKesulitan() {
	for (var k = 0; k < ularTombolKes.length; k++) {
		var g = ularTombolKes[k].graphics;
		g.clear();
		g.beginFill(k == ularKesulitan ? 0xE8A317 : 0xFFFFFF, k == ularKesulitan ? 1 : 0.6);
		g.drawRoundRect(0, 0, 118, 36, 10, 10);
		g.endFill();
	}
}

function pilihKesulitan(k) {
	if (k == ularKesulitan && !ularSelesai && !ularJalan) {
		return;
	}
	mainkan("klik");
	ularKesulitan = k;
	warnaiKesulitan();
	// mulai ulang dengan pengaturan baru
	hentiUlar();
	stage.addEventListener(KeyboardEvent.KEY_DOWN, tekanUlar);
	stage.addEventListener(KeyboardEvent.KEY_UP, lepasUlar);
	stage.addEventListener(MouseEvent.MOUSE_UP, lepasPtrUlar);
	mulaiUlar();
}

function buatArah(simbol, x, nama) {
	var b = new Sprite();
	b.graphics.beginFill(0xE8A317);
	b.graphics.drawRoundRect(0, 0, 60, 52, 12, 12);
	b.graphics.endFill();
	b.x = x;
	b.y = 588;
	b.buttonMode = true;
	b.mouseChildren = false;
	var t = teks(b, simbol, 28, 0x1E2B22, 0, 6, 60, true, "center");
	t.mouseEnabled = false;
	b.addEventListener(MouseEvent.MOUSE_DOWN, function (e) { ularArahTahan[nama] = true; mulaiJalanUlar(); });
	b.addEventListener(MouseEvent.MOUSE_UP, function (e) { ularArahTahan[nama] = false; });
	b.addEventListener(MouseEvent.ROLL_OUT, function (e) { ularArahTahan[nama] = false; });
	layar.addChild(b);
}

function mulaiUlar() {
	var d = DATA[ularLevel];
	ularNyawa = 3;
	ularLangkah = 0;
	ularDimakan = [];
	ularRonde = 0;
	ularJalurHidup = [d.jalur[0]];
	ularSelesai = false;
	ularJalan = false;
	ularSorotAktif = false;
	ularSorotSisa = 0;
	if (ularTimer != null) {
		ularTimer.stop();
		ularTimer.removeEventListener(TimerEvent.TIMER, langkahUlar);
	}
	ularTimer = new Timer(40);
	ularTimer.addEventListener(TimerEvent.TIMER, langkahUlar);
	ularTimer.start();
	ularMakanan = [];
	while (ularLapisMakanan.numChildren > 0) {
		ularLapisMakanan.removeChildAt(0);
	}
	tataUlar();
	aturPapanUlar();
	tfUFakta.text = "";
	ularInfoTeks = "Tekan tombol panah atau sentuh arena untuk mulai.";
	segarkanUlar(ularInfoTeks);
}

// pemain berdiri di tengah kiri arena; waktu tahap diisi ulang
function tataUlar() {
	ularSisaWaktu = ULAR_PARAM[ularKesulitan].waktu;
}

// pelaku saat ini: urutan ke-(langkah+1) dalam rantai; mangsanya: urutan ke-langkah
function idxPemain() { var j = ularJalurHidup[0]; return j[Math.min(ularLangkah + 1, j.length - 1)]; }
function idxMangsa() { var j = ularJalurHidup[0]; return j[Math.min(ularLangkah, j.length - 2)]; }

function buatSpriteHewan(idx, skala) {
	var K = getDefinitionByName("Ular_L" + (ularLevel + 1) + "_" + idx);
	var mc = new K();
	mc.scaleX = skala;
	mc.scaleY = skala;
	mc.mouseEnabled = false;
	mc.mouseChildren = false;
	return mc;
}

// arena berisi mangsa saja (beberapa ekor), pemain berubah mengikuti tahap
function aturPapanUlar() {
	var d = DATA[ularLevel];
	while (ularMakanan.length > 0) {
		buangMakanan(ularMakanan[0]);
	}
	var im = idxMangsa();
	var ip = idxPemain();
	// pemain
	var px = (ularPemain != null) ? ularPemain.x : 90;
	var py = (ularPemain != null) ? ularPemain.y : ULAR_AH / 2;
	if (ularPemain != null && ularPemain.mc.parent != null) {
		ularPemain.mc.parent.removeChild(ularPemain.mc);
	}
	var mp = buatSpriteHewan(ip, 0.4);
	mp.filters = [new GlowFilter(0xFFFFFF, 0.9, 8, 8, 2, 2)];
	layar.addChild(mp);
	ularPemain = { x: px, y: py, gaya: gayaHewan(d.n[ip], d.peran[ip]), fase: 0, mc: mp, bergerak: false, vx: 0, vy: 0 };
	ularKepala = mp;
	// mangsa
	var P = ULAR_PARAM[ularKesulitan];
	var gm = gayaHewan(d.n[im], d.peran[im]);
	for (var i = 0; i < P.jumlah; i++) {
		var x = 0;
		var y = 0;
		for (var coba = 0; coba < 60; coba++) {
			x = 50 + Math.random() * (ULAR_AW - 100);
			y = 50 + Math.random() * (ULAR_AH - 100);
			var dx = x - ularPemain.x;
			var dy = y - ularPemain.y;
			if (dx * dx + dy * dy > 230 * 230) {
				break;
			}
		}
		var mc = buatSpriteHewan(im, 0.01);
		mc.filters = [new GlowFilter(0xFFF3B0, 0.9, 10, 10, 2, 2)];
		ularLapisMakanan.addChild(mc);
		var rec = { mc: mc, idx: im, x: x, y: y, gaya: gm, fase: Math.random() * 6, sudut: Math.random() * 6.28, ttl: 10 + Math.random() * 30, siap: false, skala: 0.29, muncul: 0 };
		ularMakanan.push(rec);
	}
	ularInfoDetik = -1;
}

function buangMakanan(m) {
	if (m.mc.parent != null) {
		m.mc.parent.removeChild(m.mc);
	}
	for (var i = 0; i < ularMakanan.length; i++) {
		if (ularMakanan[i] == m) {
			ularMakanan.splice(i, 1);
			break;
		}
	}
}

function mulaiJalanUlar() {
	if (ularSelesai || ularTimer == null) {
		return;
	}
	if (!ularJalan) {
		ularJalan = true;
		ularInfoTeks = "";
		segarkanUlar(ularInfoTeks);
	}
}

function tekanUlar(e) {
	var k = e.keyCode;
	var arah = null;
	if (k == 37 || k == 65) { arah = "kiri"; }
	else if (k == 39 || k == 68) { arah = "kanan"; }
	else if (k == 38 || k == 87) { arah = "atas"; }
	else if (k == 40 || k == 83) { arah = "bawah"; }
	if (arah != null) {
		ularArahTahan[arah] = true;
		mulaiJalanUlar();
	}
}

function lepasUlar(e) {
	var k = e.keyCode;
	if (k == 37 || k == 65) { ularArahTahan.kiri = false; }
	else if (k == 39 || k == 68) { ularArahTahan.kanan = false; }
	else if (k == 38 || k == 87) { ularArahTahan.atas = false; }
	else if (k == 40 || k == 83) { ularArahTahan.bawah = false; }
}

function lepasPtrUlar(e) {
	ularPtrAktif = false;
}

// gerakkan satu makhluk: gaya lompat bergerak hanya saat "di udara", yang lain mengalir
function geserHewan(e, vx, vy, laju) {
	var fk = GAYA_FAKTOR[e.gaya];
	if (e.gaya == "lompat") {
		fk = 1.8 * Math.abs(Math.sin(e.fase));
	} else if (e.gaya == "lari") {
		fk = 1.1 * (0.75 + 0.25 * Math.abs(Math.sin(e.fase * 1.5)));
	}
	var R = 22;
	e.x = Math.max(R, Math.min(ULAR_AW - R, e.x + vx * laju * fk));
	e.y = Math.max(R, Math.min(ULAR_AH - R, e.y + vy * laju * fk));
}

function gerakMangsa(m) {
	if (m.gaya == "diam") {
		m.fase += GAYA_LAJU.diam;
		return;
	}
	var P = ULAR_PARAM[ularKesulitan];
	var dx = ularPemain.x - m.x;
	var dy = ularPemain.y - m.y;
	var jarak = Math.sqrt(dx * dx + dy * dy) + 0.001;
	var ax = 0;
	var ay = 0;
	var laju = 0;
	m.fase += GAYA_LAJU[m.gaya];
	if (m.gaya == "hanyut") {
		m.ttl--;
		if (m.ttl <= 0) { m.sudut += (Math.random() - 0.5) * 2; m.ttl = 30 + Math.random() * 40; }
		geserHewan(m, Math.cos(m.sudut), Math.sin(m.sudut) * 0.6, 1.2);
		return;
	}
	if (jarak < P.sadar) {
		// menghindar dari pemangsa, sambil sedikit berbelok supaya tidak lurus
		m.ttl--;
		if (m.ttl <= 0) { m.belok = (Math.random() - 0.5) * 1.2; m.ttl = 12 + Math.random() * 20; }
		var b = (m.belok == undefined) ? 0 : m.belok;
		var ux = -dx / jarak;
		var uy = -dy / jarak;
		ax = ux * Math.cos(b) - uy * Math.sin(b);
		ay = ux * Math.sin(b) + uy * Math.cos(b);
		// terdesak di dinding: meluncur menyusuri dinding menjauhi pemain
		var tepi = 36;
		if ((m.x < tepi && ax < 0) || (m.x > ULAR_AW - tepi && ax > 0)) {
			ax = 0;
			ay = (dy > 0) ? -1 : 1;
		}
		if ((m.y < tepi && ay < 0) || (m.y > ULAR_AH - tepi && ay > 0)) {
			ay = 0;
			ax = (dx > 0) ? -1 : 1;
		}
		laju = P.lari;
	} else {
		m.ttl--;
		if (m.ttl <= 0) { m.sudut += (Math.random() - 0.5) * 2.4; m.ttl = 20 + Math.random() * 40; }
		ax = Math.cos(m.sudut);
		ay = Math.sin(m.sudut);
		if ((m.x < 40 && ax < 0) || (m.x > ULAR_AW - 40 && ax > 0)) { m.sudut = Math.PI - m.sudut; ax = Math.cos(m.sudut); }
		if ((m.y < 40 && ay < 0) || (m.y > ULAR_AH - 40 && ay > 0)) { m.sudut = -m.sudut; ay = Math.sin(m.sudut); }
		laju = P.jalan;
	}
	geserHewan(m, ax, ay, laju);
}

// satu ketukan permainan (25 kali per detik)
function langkahUlar(e) {
	if (ularSelesai || ularPemain == null) {
		return;
	}
	// jeda saat panel suara terbuka
	if (panelSuara != null && panelSuara.parent != null) {
		return;
	}
	var d = DATA[ularLevel];
	var P = ULAR_PARAM[ularKesulitan];
	// arah pemain: tombol (tahan) atau menuju jari/kursor
	var vx = 0;
	var vy = 0;
	if (ularArahTahan.kiri) { vx -= 1; }
	if (ularArahTahan.kanan) { vx += 1; }
	if (ularArahTahan.atas) { vy -= 1; }
	if (ularArahTahan.bawah) { vy += 1; }
	if (vx == 0 && vy == 0 && ularPtrAktif) {
		var tx = stage.mouseX - ULAR_X - ularPemain.x;
		var ty = stage.mouseY - ULAR_Y - ularPemain.y;
		var tj = Math.sqrt(tx * tx + ty * ty);
		if (tj > 14) {
			vx = tx / tj;
			vy = ty / tj;
		}
	}
	var len = Math.sqrt(vx * vx + vy * vy);
	if (len > 0) {
		vx /= len;
		vy /= len;
	}
	var gerak = (len > 0) && ularJalan;
	ularPemain.bergerak = gerak;
	if (gerak) {
		ularPemain.fase += GAYA_LAJU[ularPemain.gaya];
		ularPemain.vx = vx;
		ularPemain.vy = vy;
		geserHewan(ularPemain, vx, vy, ULAR_KECEPATAN_PEMAIN);
	} else {
		ularPemain.fase += 0.05;
	}
	if (ularJalan) {
		for (var i = 0; i < ularMakanan.length; i++) {
			if (ularMakanan[i].muncul >= 1) {
				gerakMangsa(ularMakanan[i]);
			}
		}
		ularSisaWaktu -= 0.04;
		// tangkap mangsa yang tersentuh
		for (var j = ularMakanan.length - 1; j >= 0; j--) {
			var m = ularMakanan[j];
			var dx = m.x - ularPemain.x;
			var dy = m.y - ularPemain.y;
			if (m.muncul >= 1 && dx * dx + dy * dy < 40 * 40) {
				tangkapUlar(m);
				if (ularSelesai) {
					return;
				}
				break;
			}
		}
		if (ularSisaWaktu <= 0 && !ularSelesai) {
			waktuHabis();
			if (ularSelesai) {
				return;
			}
		}
	}
	gambarUlar();
	var det = Math.ceil(ularSisaWaktu);
	if (det != ularInfoDetik) {
		ularInfoDetik = det;
		segarkanUlar(ularInfoTeks);
	}
}

function tangkapUlar(m) {
	var d = DATA[ularLevel];
	var mx = ULAR_X + m.x;
	var my = ULAR_Y + m.y;
	ularDimakan.push(m.idx);
	buangMakanan(m);
	mainkan("benar");
	ledakan(mx, my, 14, [0xE8A317, 0xFFF3B0, 0xFFFFFF]);
	teksMelayang(d.n[m.idx] + " ditangkap!", mx, my - 30, 0xFFF3B0);
	maskotReaksi("senang");
	if (ularMakanan.length > 0) {
		tfUFakta.text = d.fakta[m.idx];
		ularInfoTeks = "Bagus! Tinggal " + ularMakanan.length + " " + d.n[m.idx] + " lagi.";
		segarkanUlar(ularInfoTeks);
		return;
	}
	// semua mangsa tahap ini habis
	ularLangkah++;
	ularDimakan = [];
	tfUFakta.text = d.fakta[m.idx];
	if (ularLangkah >= ularJalurHidup[0].length - 1) {
		// satu rantai selesai: pemain sudah menjadi konsumen puncak
		if (ularRonde + 1 < d.jalur.length) {
			ularRonde++;
			ularJalurHidup = [d.jalur[ularRonde]];
			ularLangkah = 0;
			tataUlar();
			aturPapanUlar();
			teksMelayang("Rantai berikutnya!", mx, my - 30, 0xFFF3B0);
			mainkan(namaSuara(d.n[idxPemain()]), 0.7);
			ularInfoTeks = "Rantai 1 selesai! Sekarang rantai 2.";
			segarkanUlar(ularInfoTeks);
			return;
		}
		teksMelayang("Rantai selesai!", mx, my - 30, 0xFFF3B0);
		akhiriUlar(true);
		return;
	}
	// berubah menjadi pemangsa berikutnya
	var nama = d.n[idxPemain()];
	teksMelayang("Kamu jadi " + nama + "!", mx, my - 30, 0xFFF3B0);
	mainkan(namaSuara(nama), 0.7);
	tataUlar();
	aturPapanUlar();
	ledakan(ULAR_X + ularPemain.x, ULAR_Y + ularPemain.y, 18, [0xFFFFFF, 0xE8A317, 0x81D4FA]);
	ularInfoTeks = "Berubah! Sekarang kamu " + nama + ". Kejar " + d.n[idxMangsa()] + "!";
	segarkanUlar(ularInfoTeks);
}

function waktuHabis() {
	ularNyawa--;
	mainkan("salah");
	kilatLayar(0xEF5350, 0.3);
	getar(layar, 10, 18);
	maskotReaksi("sedih");
	if (ularNyawa <= 0) {
		akhiriUlar(false);
		return;
	}
	tataUlar();
	ularInfoTeks = "Waktu habis! Nyawa berkurang, coba lagi.";
	segarkanUlar(ularInfoTeks);
}

function akhiriUlar(menang) {
	ularSelesai = true;
	ularMenang = menang;
	maskotReaksi(menang ? "senang" : "sedih");
	if (menang) {
		konfeti(30);
	}
	if (ularTimer != null) {
		ularTimer.stop();
	}
	if (menang && ularNyawa > lagu.data.ular[ularLevel]) {
		lagu.data.ular[ularLevel] = ularNyawa;
		lagu.flush();
	}
	// kirim hasil ke Google Sheets (lembar Ular)
	if (lagu.data.identitas != undefined) {
		var du = dasar("ular");
		du.level = ularLevel + 1;
		du.bintang = menang ? ularNyawa : 0;
		du.hasil = menang ? "menang" : "kalah";
		du.dari_kuis = dariKuis ? "ya" : "tidak";
		kirimData(du);
	}
	ularInfoTeks = menang ? "Rantai makanan lengkap!" : "Nyawa habis.";
	segarkanUlar(ularInfoTeks);
	var t = new Timer(1100, 1);
	t.addEventListener(TimerEvent.TIMER_COMPLETE, function (e) {
		if (sesuai("Ular") && root.currentFrameLabel != null && root.currentFrameLabel.indexOf("main") == 0) {
			ke(7);
		}
	});
	t.start();
}

function segarkanUlar(info) {
	var d = DATA[ularLevel];
	var pem = d.n[idxPemain()];
	var judulRonde = (d.jalur.length > 1) ? ("Rantai " + (ularRonde + 1) + " dari " + d.jalur.length + "\n") : "";
	var tahap = "Tahap " + Math.min(ularLangkah + 1, ularJalurHidup[0].length - 1) + " dari " + (ularJalurHidup[0].length - 1);
	tfUDimakan.text = judulRonde + tahap + "\nKamu: " + pem + " (" + d.peran[idxPemain()] + ")\nKejar: " + d.n[idxMangsa()] + ", sisa " + ularMakanan.length;
	tfUNyawa.y = tfUDimakan.y + tfUDimakan.height + 12;
	tfUNyawa.text = "Nyawa: " + ularNyawa + "   Waktu: " + Math.max(0, Math.ceil(ularSisaWaktu)) + " dtk";
	tfUFakta.y = tfUNyawa.y + 40;
	tfUInfo.text = info;
}

// menggambar bayangan dan menganimasikan semua makhluk sesuai gaya geraknya
function terapkanGaya(e, skala, bergerak) {
	var f = e.fase;
	var dy = 0;
	var dx = 0;
	var rot = 0;
	var sx = skala;
	var sy = skala;
	var tinggi = 0;
	if (e.gaya == "lompat") {
		var h = Math.abs(Math.sin(f));
		tinggi = h;
		dy = -h * 18;
		sy = skala * (1 - (1 - h) * 0.14);
		sx = skala * (1 + (1 - h) * 0.1);
	} else if (e.gaya == "ular") {
		rot = Math.sin(f) * 16;
		dx = Math.sin(f * 1.4) * 3;
	} else if (e.gaya == "terbang") {
		dy = -10 + Math.sin(f) * 6;
		tinggi = 0.7;
		sx = skala * (1 + Math.sin(f * 3) * 0.09);
	} else if (e.gaya == "lari") {
		dy = -Math.abs(Math.sin(f * 1.5)) * 7;
		rot = Math.sin(f * 1.5) * 6;
	} else if (e.gaya == "renang") {
		dx = Math.sin(f * 0.8) * 2;
		dy = Math.sin(f) * 4;
		rot = Math.sin(f) * 8;
	} else if (e.gaya == "merayap") {
		sx = skala * (1 + Math.sin(f * 2) * 0.07);
		sy = skala * (1 - Math.sin(f * 2) * 0.05);
	} else {
		rot = Math.sin(f * 0.6) * 5;
		sx = skala * (1 + Math.sin(f) * 0.03);
		sy = sx;
	}
	e.mc.x = ULAR_X + e.x + dx;
	e.mc.y = ULAR_Y + e.y + dy;
	e.mc.rotation = rot;
	e.mc.scaleX = sx;
	e.mc.scaleY = sy;
	var g = ularGfx.graphics;
	var rr = 15 * (skala / 0.29) * (1 - tinggi * 0.35);
	g.beginFill(0x000000, 0.28 * (1 - tinggi * 0.4));
	g.drawEllipse(ULAR_X + e.x - rr, ULAR_Y + e.y + 12 - rr * 0.35, rr * 2, rr * 0.7);
	g.endFill();
}

function gambarUlar() {
	var g = ularGfx.graphics;
	g.clear();
	var sorot = (ularSorotSisa > 0);
	for (var i = 0; i < ularMakanan.length; i++) {
		var m = ularMakanan[i];
		if (m.muncul < 1) {
			m.muncul = Math.min(1, m.muncul + 0.08);
			m.skala = 0.29 * Math.max(0.05, m.muncul);
		}
		terapkanGaya(m, m.skala, true);
		if (sorot != (m.sorot == true)) {
			m.sorot = sorot;
			m.mc.filters = [new GlowFilter(sorot ? 0xFF5252 : 0xFFF3B0, 0.95, sorot ? 22 : 10, sorot ? 22 : 10, sorot ? 3 : 2, 2)];
		}
	}
	if (ularPemain != null) {
		terapkanGaya(ularPemain, 0.4, ularPemain.bergerak);
	}
}

function bangunUlarHasil() {
	if (!sesuai("Ular")) {
		return;
	}
	root.stop();
	bersihkan();
	mainkan(ularMenang ? "menang" : "kalah");
	var d = DATA[ularLevel];
	// susunan teks dari atas ke bawah, setiap baris diberi jarak sesuai tingginya
	var yy = 110;
	var t1 = teks(layar, ularMenang ? "Rantai makanan selesai!" : "Yah, nyawa habis", 46, ularMenang ? 0xE8A317 : 0xFFFFFF, 0, yy, 1280, true, "center");
	yy += t1.height + 8;
	if (ularMenang) {
		var t2 = teks(layar, "Bintang game: " + ularNyawa + " dari 3", 32, 0xFFFFFF, 0, yy, 1280, true, "center");
		yy += t2.height + 10;
		var t3 = teks(layar, "Kamu sudah menjadi setiap hewan dalam rantai makanan, dari pemakan produsen sampai konsumen puncak.", 22, 0xFFFFFF, 140, yy, 1000, false, "center");
		yy += t3.height + 6;
	} else {
		var t4 = teks(layar, "Ingat: tangkap semua mangsamu sebelum waktu habis, lalu berubah menjadi pemangsa berikutnya.", 22, 0xFFFFFF, 140, yy, 1000, false, "center");
		yy += t4.height + 6;
	}
	var t5 = teks(layar, "Rekor bintang di habitat ini: " + lagu.data.ular[ularLevel] + " dari 3", 22, 0xE8A317, 0, yy, 1280, true, "center");
	yy += t5.height + 6;
	if (dariKuis) {
		teks(layar, "Tekan Lanjut untuk melihat hasil kuis dan ending level ini.", 20, 0xFFFFFF, 140, yy, 1000, false, "center");
	}
	sambung("btnMain", function () { ke(2 + ularLevel); });
	sambung("btnPilih", function () { ke(1); });
	sambung("btnPeta", keMenuPeta);
	// jika Game Rantai dibuka setelah kuis: tampilkan tombol Lanjut ke ending level
	var tl = root.getChildByName("btnLanjut");
	var tp = root.getChildByName("btnPilih");
	var tk = root.getChildByName("btnPeta");
	if (tl != null) {
		tl.visible = dariKuis;
		tl.y = 510;
	}
	if (tp != null) {
		tp.visible = !dariKuis;
	}
	if (tk != null) {
		tk.visible = !dariKuis;
	}
	if (dariKuis) {
		sambung("btnLanjut", function () {
			dariKuis = false;
			root.gotoAndStop(hasilBenar ? 8 : 9, "Level" + (ularLevel + 1));
		});
	}
}

// ---------- data tersimpan ----------
function ambilPetunjuk() {
	var kunci = "l" + levelAktif;
	if (lagu.data.petunjuk[kunci] == undefined) {
		var a = [];
		for (var i = 0; i < DATA[levelAktif].n.length; i++) {
			a.push(false);
		}
		lagu.data.petunjuk[kunci] = a;
	}
	// data lama (jumlah makhluk di level bertambah) dilengkapi
	var pj = lagu.data.petunjuk[kunci];
	while (pj.length < DATA[levelAktif].n.length) {
		pj.push(false);
	}
	return pj;
}

function hitungDitemukan() {
	var p = ambilPetunjuk();
	var n = 0;
	for (var i = 0; i < p.length; i++) {
		if (p[i] == true) {
			n++;
		}
	}
	return n;
}

function ambangPapan() {
	return Math.min(3, DATA[levelAktif].n.length);
}

function jumlahEnding() {
	var n = 0;
	for (var i = 0; i < 5; i++) {
		if (lagu.data.ending["l" + i + "baik"] == true) {
			n++;
		}
		if (lagu.data.ending["l" + i + "buruk"] == true) {
			n++;
		}
	}
	return n;
}

// ============================================================
// SCENE MENU, PETA, AKHIR
// ============================================================
function bangunMenu() {
	if (!sesuai("Menu")) {
		return;
	}
	root.stop();
	muatAwal();
	bersihkan();
	sambung("btnMulai", mulai);
	sambung("btnPetunjuk", keBantuan);
	sambung("btnKeluar", keluar);
}

function mulai() {
	if (TAHAP < 3) {
		pesan("Scene Identitas belum dibuat (tahap 3)");
		return;
	}
	root.gotoAndStop(1, "Identitas");
}

function keBantuan() {
	if (TAHAP < 2) {
		pesan("Scene Petunjuk belum dibuat (tahap 2)");
		return;
	}
	root.gotoAndStop(1, "Petunjuk");
}

// fscommand("quit") menutup aplikasi hasil publish (EXE/projector).
// Di browser, pesan terima kasih tetap tampil dan jendela bisa ditutup manual.
function keluar() {
	pesan("Terima kasih sudah bermain!");
	try {
		fscommand("quit");
		navigateToURL(new URLRequest("javascript:window.close();"), "_self");
	} catch (e) {
	}
}

function bangunPetunjuk() {
	if (!sesuai("Petunjuk")) {
		return;
	}
	root.stop();
	bersihkan();
	// MEDALI: aturan nomor 7, gaya dan jarak sama dengan nomor 1-6 (tiap baris berjarak 70)
	teks(layar, "7.  Raih medali tiap habitat: Perunggu, Perak, atau Emas.", 26, 0xFFFFFF, 138, 578, 1004, false);
	var tk = root.getChildByName("btnKembali");
	if (tk != null) {
		tk.y = 640;
	}
	sambung("btnKembali", function () { root.gotoAndStop(1, "Menu"); });
}

// ============================================================
// SCENE IDENTITAS: pemain mengisi nama, kelas, sekolah sebelum bermain
// Di stage: kotakNama, kotakKelas, kotakSekolah (kotak putih), label, btnMasuk, btnKembali
// Kolom isian (TextField input) dibuat lewat kode tepat di atas kotak putih
// ============================================================
var tfNama = null;
var tfKelas = null;
var tfSekolah = null;

function buatIsian(namaKotak, awal) {
	var kt = root.getChildByName(namaKotak);
	var tf = new TextField();
	tf.defaultTextFormat = new TextFormat("Calibri", 26, 0x1E2B22);
	tf.type = TextFieldType.INPUT;
	tf.maxChars = 40;
	tf.x = kt.x + 14;
	tf.y = kt.y + 10;
	tf.width = 672;
	tf.height = 40;
	tf.text = awal;
	layar.addChild(tf);
	return tf;
}

function bangunIdentitas() {
	if (!sesuai("Identitas")) {
		return;
	}
	root.stop();
	bersihkan();
	var id = lagu.data.identitas;
	// kolom selalu kosong supaya data pemain sebelumnya tidak ikut terisi
	tfNama = buatIsian("kotakNama", "");
	tfKelas = buatIsian("kotakKelas", "");
	tfSekolah = buatIsian("kotakSekolah", "");
	if (id != null) {
		teks(layar, "Pemain sebelumnya: " + id.nama + " (" + id.kelas + "). Ketik nama dan kelas yang sama untuk melanjutkan progres.",
			17, 0xFFF3B0, 240, 516, 800, true, "center");
	}
	stage.focus = tfNama;
	sambung("btnMasuk", simpanIdentitas);
	sambung("btnKembali", function () { root.gotoAndStop(1, "Menu"); });
}

function rapikan(t) {
	return t.replace(/^\s+|\s+$/g, "");
}

function simpanIdentitas() {
	var n = rapikan(tfNama.text);
	var k = rapikan(tfKelas.text);
	var sk = rapikan(tfSekolah.text);
	if (n.length < 2 || k.length < 1) {
		pesan("Nama dan kelas wajib diisi");
		return;
	}
	if (sk == "") {
		sk = "-";
	}
	var lama = lagu.data.identitas;
	var sama = (lama != null) && (String(lama.nama).toLowerCase() == n.toLowerCase()) && (String(lama.kelas).toLowerCase() == k.toLowerCase());
	if (sama) {
		lama.sekolah = sk;
		lagu.data.identitas = lama;
	} else {
		setelAwal();     // pemain baru memulai dari awal
		lagu.data.identitas = { id: "P" + acak(), nama: n, kelas: k, sekolah: sk };
	}
	lagu.flush();
	kirimData(dasar("daftar"));
	keMenuPeta();
}

function bangunPeta() {
	if (!sesuai("Peta")) {
		return;
	}
	root.stop();
	bersihkan();
	for (var i = 0; i < 5; i++) {
		pasangLevel(i);
	}
	if (URL_SHEETS == "" && TAMPIL_STATUS) {
		teks(layar, "URL Google Sheets belum diisi di kode, data tidak dikirim.", 18, 0xE8A317, 0, 690, 1280, true, "center");
	}
	if (lagu.data.identitas != undefined) {
		teks(layar, "Pemain: " + lagu.data.identitas.nama + " (" + lagu.data.identitas.kelas + ")", 22, 0xE8A317, 0, 150, 1280, true, "center");
	}
	petaAnim();
	sambung("btnMenu", function () { root.gotoAndStop(1, "Menu"); });
	var th = root.getChildByName("btnHasil");
	if (th != null) {
		if (TAHAP >= 10) {
			sambung("btnHasil", function () { root.gotoAndStop(1, "Akhir"); });
		} else {
			th.visible = false;
		}
	}
	var tu = root.getChildByName("btnUlar");
	if (tu != null) {
		if (TAHAP >= 11) {
			sambung("btnUlar", function () { root.gotoAndStop(1, "Ular"); });
		} else {
			tu.visible = false;
		}
	}
}

function pasangLevel(i) {
	var m = root.getChildByName("lvl" + i);
	if (m == null) {
		return;
	}
	var siap = (i < jumlahLevelSiap());
	var terbuka = siap && ((i == 0) || (lagu.data.bintang[i - 1] > 0));
	var ket = terbuka ? ("Bintang: " + lagu.data.bintang[i] + "/3") : (siap ? "Terkunci" : "Belum dibuat");
	teks(layar, ket, 20, 0xFFFFFF, m.x, m.y + 200, 215, true, "center");
	if (terbuka && lagu.data.medali[i] > 0) {
		var md = gambarMedali(i, lagu.data.medali[i], 19);   // MEDALI: tampil di pojok kartu level
		md.x = 190;
		md.y = 30;
		m.addChild(md);
	}
	if (terbuka) {
		sambung("lvl" + i, function () { masukLevelAnim(i); });
	} else {
		m.alpha = 0.45;
	}
}

function bangunAkhir() {
	if (!sesuai("Akhir")) {
		return;
	}
	root.stop();
	bersihkan();
	var total = 0;
	for (var i = 0; i < 5; i++) {
		total += lagu.data.bintang[i];
	}
	mainkan("menang");
	// MEDALI: tulisan bintang dirapatkan ke atas supaya ada tempat untuk koleksi medali
	for (var c = 0; c < root.numChildren; c++) {
		var anak = root.getChildAt(c);
		if (anak instanceof StaticText && anak.text == "Total bintang") {
			anak.y = 132;
		}
	}
	var tp = root.getChildByName("btnPeta");
	if (tp != null) {
		tp.y = 618;
	}
	var tfTotal = teks(layar, "0 dari 15", 52, 0xE8A317, 0, 162, 1280, true, "center");
	hitungNaik(tfTotal, total, " dari 15");
	teks(layar, "Ending diraih: " + jumlahEnding() + " dari 10", 24, 0xFFFFFF, 0, 230, 1280, false, "center");
	bangunKoleksiMedali();
	if (lagu.data.identitas != undefined) {
		var sel = dasar("selesai");
		sel.total_bintang = total;
		sel.ending_diraih = jumlahEnding();
		var hm = hitungJenisMedali();
		sel.medali_emas = hm[3];
		sel.medali_perak = hm[2];
		sel.medali_perunggu = hm[1];
		sel.lencana = daftarLencanaDiraih().join(", ");
		kirimData(sel);
	}
	sambung("btnPeta", keMenuPeta);
}

// ============================================================
// FASE 1 - SELIDIKI (frame label "selidiki")
// ============================================================
var tfCatatan = null;
var tmbPapan = null;

function bangunSelidiki() {
	if (!sesuai("Level")) {
		return;
	}
	tentukanLevel();
	root.stop();
	bersihkan();
	var d = DATA[levelAktif];
	for (var i = 0; i < d.n.length; i++) {
		pasangObjek(i);
		muatSuara(namaSuara(d.n[i]));
	}
	tfCatatan = teks(layar, "", 18, 0xFFFFFF, 560, 608, 380, true);
	tfCatatan.autoSize = TextFieldAutoSize.LEFT;
	buatTracker();
	tmbPapan = sambung("btnPapan", bukaPapan);
	sambung("btnPeta", keMenuPeta);
	perbaruiCatatan();
}

function pasangObjek(i) {
	var o = root.getChildByName("obj" + i);
	if (o == null) {
		return;
	}
	sambung("obj" + i, function () { bukaKartu(i); }, "");
}

function bukaKartu(i) {
	var p = ambilPetunjuk();
	var baru = (p[i] != true);
	p[i] = true;
	lagu.flush();
	mainkan("kartu", 0.7);
	mainkan(namaSuara(DATA[levelAktif].n[i]));
	maskotDiam();

	var modal = new Sprite();
	modal.graphics.beginFill(0x000000, 0.55);
	modal.graphics.drawRect(0, 0, 1280, 720);
	modal.graphics.endFill();
	modal.alpha = 0;
	layar.addChild(modal);

	// kartu petunjuk = simbol dari Library (Kartu_L1_0, Kartu_L1_1, ...)
	var grup = null;
	try {
		var KelasKartu = getDefinitionByName("Kartu_L" + (levelAktif + 1) + "_" + i);
		grup = new KelasKartu();
	} catch (err) {
		console.log("[Kartu] simbol tidak ditemukan: Kartu_L" + (levelAktif + 1) + "_" + i);
		layar.removeChild(modal);
		perbaruiCatatan();
		return;
	}
	grup.x = 640;
	grup.y = 360;
	modal.addChild(grup);

	// lencana peran berwarna di tepi atas kartu
	var peran = DATA[levelAktif].peran[i];
	var bb = grup.getBounds(modal);
	var lenc = new Sprite();
	lenc.graphics.lineStyle(3, 0xFFFFFF);
	lenc.graphics.beginFill(warnaPeran(peran));
	lenc.graphics.drawRoundRect(-130, -22, 260, 44, 44, 44);
	lenc.graphics.endFill();
	teks(lenc, peran, 24, 0xFFFFFF, -130, -16, 260, true, "center");
	lenc.x = 640;
	lenc.y = Math.max(30, bb.y);
	lenc.scaleX = 0;
	lenc.scaleY = 0;
	modal.addChild(lenc);

	var tutup = grup.getChildByName("btnTutup");
	if (tutup != null) {
		tutup.buttonMode = true;
		tutup.mouseChildren = false;
		tutup.addEventListener(MouseEvent.CLICK, function (e) {
			mainkan("klik");
			tutup.mouseEnabled = false;
			tween(grup, { scaleX: 0.6, scaleY: 0.6 }, 7, easeKeluar);
			tween(modal, { alpha: 0 }, 7, easeKeluar, 0, function () {
				if (modal.parent != null) {
					modal.parent.removeChild(modal);
				}
				if (sesuai("Level") && root.currentFrameLabel == "selidiki") {
					trackerPop = baru ? i : -1;
					perbaruiCatatan();
					komentarPetunjuk(i, baru);
				}
			});
		});
	}

	// kartu zoom masuk dengan sedikit pantulan, lencana peran menyusul
	grup.scaleX = 0.3;
	grup.scaleY = 0.3;
	tween(grup, { scaleX: 1, scaleY: 1 }, 18, easeBalik);
	tween(modal, { alpha: 1 }, 8, easeKeluar);
	tween(lenc, { scaleX: 1, scaleY: 1 }, 22, easeElastis, 8);
	if (baru) {
		ledakan(640, 360, 16, [0xE8A317, 0xFFF3B0, 0xFFFFFF]);
	}
}

function perbaruiCatatan() {
	var d = DATA[levelAktif];
	var p = ambilPetunjuk();
	var ada = "";
	for (var i = 0; i < p.length; i++) {
		if (p[i] == true) {
			ada += d.n[i] + "  ";
		}
	}
	tfCatatan.text = "Catatan " + hitungDitemukan() + " dari " + p.length + ":  " + ada;
	if (tmbPapan != null) {
		tmbPapan.alpha = (hitungDitemukan() >= ambangPapan()) ? 1 : 0.6;
	}
	perbaruiTracker();
}

function bukaPapan() {
	if (hitungDitemukan() >= ambangPapan()) {
		ke(2);
	} else {
		pesan("Temukan minimal " + ambangPapan() + " petunjuk dulu. Sekarang baru " + hitungDitemukan() + ".");
	}
}

// ============================================================
// FASE 2 - PAPAN BUKTI (frame label "papan")
// Di stage: slot0.. (kotak tujuan), chip0.. (petunjuk yang digeser)
// ============================================================
var isi = null;          // isi[k] = nomor petunjuk di kotak k, atau -1
var slotDari = null;     // slotDari[nomor] = kotak yang ditempati, atau -1
var asalX = null;
var asalY = null;
var aktif = null;
var kunciPapan = false;

function bangunPapan() {
	if (!sesuai("Level")) {
		return;
	}
	tentukanLevel();
	root.stop();
	bersihkan(true);
	kunciPapan = false;
	aktif = null;
	var d = DATA[levelAktif];
	var n = d.n.length;
	var p = ambilPetunjuk();
	isi = [];
	slotDari = [];
	asalX = [];
	asalY = [];

	var posisi = [];
	for (var i = 0; i < n; i++) {
		posisi.push(i);
		isi.push(-1);
		slotDari.push(-1);
	}
	posisi.sort(function (a, b) { return Math.random() < 0.5 ? -1 : 1; });

	for (var j = 0; j < n; j++) {
		var c = root.getChildByName("chip" + j);
		if (c == null) {
			continue;
		}
		c.x = 60 + (1160 / n) * (posisi[j] + 0.5) - 85;
		c.y = 520;
		asalX.push(c.x);
		asalY.push(c.y);
		if (p[j] == true) {
			c.buttonMode = true;
			c.mouseChildren = false;
			c.addEventListener(MouseEvent.MOUSE_DOWN, chipTurun);
		} else {
			c.visible = false;     // belum ditemukan, belum bisa digeser
		}
	}

	var bl = root.getChildByName("btnLanjut");
	if (bl != null) {
		bl.visible = false;
	}
	sambung("btnPeriksa", periksa);
	sambung("btnSelidiki", function () { ke(1); });
}

function nomorChip(c) {
	return int(String(c.name).substr(4));
}

function chipTurun(e) {
	if (kunciPapan) {
		return;
	}
	var c = e.currentTarget;
	mainkan("pop");
	hentikanTween(c);
	c.alpha = 1;
	c.filters = [new GlowFilter(0xFFFFFF, 0.9, 14, 14, 2, 2)];
	c.startDrag();
	var no = nomorChip(c);
	if (slotDari[no] >= 0) {
		isi[slotDari[no]] = -1;
		slotDari[no] = -1;
	}
	aktif = c;
	stage.addEventListener(MouseEvent.MOUSE_UP, chipLepas);
}

function chipLepas(e) {
	stage.removeEventListener(MouseEvent.MOUSE_UP, chipLepas);
	if (aktif == null) {
		return;
	}
	var c = aktif;
	aktif = null;
	c.stopDrag();
	c.filters = [];
	setSorotSlot(-1);
	var no = nomorChip(c);
	var terbaik = -1;
	var jarakMin = 100;
	for (var k = 0; k < isi.length; k++) {
		var sl = root.getChildByName("slot" + k);
		var dx = (c.x + 85) - (sl.x + 100);
		var dy = (c.y + 28) - (sl.y + 45);
		var jr = Math.sqrt(dx * dx + dy * dy);
		if (jr < jarakMin && isi[k] == -1) {
			jarakMin = jr;
			terbaik = k;
		}
	}
	if (terbaik >= 0) {
		var tujuan = root.getChildByName("slot" + terbaik);
		slotDari[no] = terbaik;
		isi[terbaik] = no;
		mainkan("snap");
		// chip meluncur ke kotak dengan sedikit pantulan, kotak ikut membesar sebentar
		tween(c, { x: tujuan.x + 15, y: tujuan.y + 17 }, 9, easeBalik);
		popObjek(tujuan, 1.06);
		ledakan(tujuan.x + 100, tujuan.y + 45, 8, [0xE8A317, 0xFFFFFF]);
	} else {
		tween(c, { x: asalX[no], y: asalY[no] }, 10, easeBalik);
	}
}

function periksa() {
	if (kunciPapan) {
		return;
	}
	kunciPapan = true;
	setSorotSlot(-1);
	mainkan("selesai");
	var n = DATA[levelAktif].n.length;
	var benar = 0;
	for (var k = 0; k < n; k++) {
		var ok = (isi[k] == k);
		if (ok) {
			benar++;
		}
		// tiap kotak diberi warna hasil: hijau benar, merah salah
		var sl = root.getChildByName("slot" + k);
		if (sl != null) {
			sl.filters = [new GlowFilter(ok ? 0x4CAF50 : 0xEF5350, 1, 18, 18, 3, 2)];
			if (ok) {
				popObjek(sl, 1.08);
			} else {
				getarObjek(sl, 8, 20);
			}
		}
	}
	var skor = Math.round(100 * benar / n);
	lagu.data.skor[levelAktif] = skor;
	lagu.flush();
	var tfSkor = teks(layar, "Skor papan bukti: " + skor, 26, 0xE8A317, 320, 632, 360, true, "center");
	tfSkor.alpha = 0;
	tween(tfSkor, { alpha: 1 }, 12, easeKeluar);
	var bp = root.getChildByName("btnPeriksa");
	if (bp != null) {
		bp.visible = false;
	}
	var bl = root.getChildByName("btnLanjut");
	if (bl != null) {
		bl.visible = true;
		sambung("btnLanjut", function () { ke(3); });
		denyutkan("btnLanjut");
	}
	if (skor == 100) {
		konfeti(60);
		maskotBicara("Sempurna! Rantai makanannya tersusun dengan benar. " + rantaiTeks(levelAktif) + ".", "senang", 170);
	} else {
		kilatLayar(0xEF5350, 0.15);
		maskotBicara("Kotak yang bersinar merah masih keliru. Ingat: panah berarti \"dimakan oleh\", jadi produsen selalu di kotak pertama.", "sedih", 170);
	}
}

// ============================================================
// FASE 3 - KUIS 5 SOAL (frame label "soal1" sampai "soal5")
// Di stage: opsi0..opsi3 (kotak pilihan), teks soal dan pilihan sudah ada di stage
// ============================================================
var pilihan = -1;
var soalKe = 0;
var benarCount = 0;

function bangunSoal(k) {
	if (!sesuai("Level")) {
		return;
	}
	tentukanLevel();
	root.stop();
	bersihkan();
	soalKe = k;
	pilihan = -1;
	lpTerpakai = false;
	jawabTertunda = false;
	if (k == 0) {
		benarCount = 0;
		streak = 0;
		bantuanSisa = 2;
	}
	for (var i = 0; i < 4; i++) {
		pasangOpsi(i);
	}
	sambung("btnJawab", jawab);
}

function pasangOpsi(i) {
	var m = root.getChildByName("opsi" + i);
	if (m == null) {
		return;
	}
	// instance yang sama dipakai ulang antar soal, jadi sorotan soal sebelumnya harus dibersihkan
	m.alpha = 1;
	m.filters = [];
	m.mouseEnabled = true;
	sambung("opsi" + i, function () { pilihOpsi(i); });
}

function pilihOpsi(i) {
	if (jawabTertunda) {
		return;
	}
	pilihan = i;
	for (var k = 0; k < 4; k++) {
		var m = root.getChildByName("opsi" + k);
		if (!m.mouseEnabled) {
			continue;     // pilihan yang sudah dihapus bantuan Hoo tetap redup
		}
		m.alpha = (k == i) ? 1 : 0.55;
		m.filters = (k == i) ? [new GlowFilter(0xE8A317, 1, 12, 12, 3)] : [];
	}
	popObjek(root.getChildByName("opsi" + i), 1.04);
	mainkan("pop", 0.5);
}

function jawab() {
	if (pilihan < 0 || jawabTertunda) {
		return;
	}
	jawabTertunda = true;
	var benar = (pilihan == DATA[levelAktif].benar[soalKe]);
	if (benar) {
		benarCount++;
		mainkan("benar");
	} else {
		mainkan("salah");
	}
	// tampilkan dulu benar/salahnya beserta penjelasan Hoo, baru pindah soal
	umpanBalikSoal(benar);
	var jeda = new Timer(benar ? 800 : 2200, 1);
	jeda.addEventListener(TimerEvent.TIMER_COMPLETE, function (e) {
		jawabTertunda = false;
		if (!sesuai("Level")) {
			return;
		}
		if (soalKe < 4) {
			ke(soalKe + 4);
		} else {
			selesaiKuis();
		}
	});
	jeda.start();
}

// ending baik jika minimal 3 dari 5 soal benar
// bintang: 1 (ending baik) + 1 (4 soal benar atau lebih) + 1 (skor papan bukti 80 ke atas)
function selesaiKuis() {
	var skor = lagu.data.skor[levelAktif];
	// MEDALI: simpan hasil putaran ini, medali dihitung di layar ending (setelah Game Rantai)
	medaliTertunda = true;
	medaliBenar = benarCount;
	medaliSkor = skor;
	medaliTanpaBantuan = (bantuanSisa >= 2);
	ularMenang = false;
	hasilBenar = (benarCount >= 3);
	var bintang = 0;
	if (hasilBenar) {
		bintang = 1;
		if (benarCount >= 4) {
			bintang++;
		}
		if (skor >= 80) {
			bintang++;
		}
	}
	if (bintang > lagu.data.bintang[levelAktif]) {
		lagu.data.bintang[levelAktif] = bintang;
	}
	lagu.data.ending["l" + levelAktif + (hasilBenar ? "baik" : "buruk")] = true;
	lagu.flush();
	if (lagu.data.identitas != undefined) {
		var hs = dasar("hasil");
		hs.level = levelAktif + 1;
		hs.skor_papan = skor;
		hs.benar = benarCount;
		hs.bintang = bintang;
		hs.ending = hasilBenar ? "baik" : "buruk";
		hs.petunjuk = hitungDitemukan();
		kirimData(hs);
	}
	// setelah kuis, pemain masuk ke Game Rantai habitat ini; ending ditampilkan setelah game selesai
	if (TAHAP >= 11) {
		dariKuis = true;
		root.gotoAndStop(2 + levelAktif, "Ular");
	} else {
		ke(hasilBenar ? 8 : 9);
	}
}

// ============================================================
// FASE 4 - ENDING (frame label "endingBaik" dan "endingBuruk")
// ============================================================
function bangunEnding() {
	if (!sesuai("Level")) {
		return;
	}
	tentukanLevel();
	root.stop();
	bersihkan();
	mainkan(root.currentFrameLabel == "endingBaik" ? "menang" : "kalah");
	var bt = lagu.data.bintang[levelAktif];
	teks(layar, "Jawaban benar: " + benarCount + " dari 5", 22, 0x1E2B22, 240, 345, 800, true, "center");
	teks(layar, "Bintang terbaik level ini: " + bt + " dari 3", 26, 0xA8650B, 240, 385, 800, true, "center");
	teks(layar, "Ending diraih: " + jumlahEnding() + " dari 10", 20, 0x1E2B22, 240, 430, 800, false, "center");
	sambung("btnPeta", keMenuPeta);
	sambung("btnLanjut", lanjutLevel);
	sambung("btnUlang", function () { root.gotoAndStop(1, "Level" + (levelAktif + 1)); });
	berikanMedaliLevel();
}

function lanjutLevel() {
	if (levelAktif < 4 && (levelAktif + 1) < jumlahLevelSiap()) {
		root.gotoAndStop(1, "Level" + (levelAktif + 2));
	} else if (levelAktif == 4 && TAHAP >= 10) {
		root.gotoAndStop(1, "Akhir");
	} else {
		keMenuPeta();
	}
}

// ============================================================
// BAGIAN BARU (v2) - MESIN ANIMASI, MASKOT "HOO", INTERAKSI TAMBAHAN
// Semua animasi dibuat lewat kode (ENTER_FRAME), jadi isi Library tidak berubah.
// Urutan: mesin tween, animasi objek stage, partikel, maskot, lalu pengait tiap scene.
// ============================================================
var animTik = 0;
var tweenList = null;
var partikel = null;
var animObjek = null;
var animState = null;
var hoverPasang = null;
var lapPartikel = null;
var kedipList = null;
var slotSorotIdx = 0;
var penunjukPeta = null;
var penunjukY = 0;
var jawabTertunda = false;
var streak = 0;
var lpTerpakai = false;
var bantuanSisa = 0;
var hintKe = 0;
var trackerChip = null;
var trackerPop = 0;
var levelMasukKunci = false;
var ularSorotIdx = 0;
var ularSorotSisa = 0;
var sapaMenu = false;
if (tweenList == null) {
	tweenList = [];
	partikel = [];
	animObjek = [];
	kedipList = [];
	trackerChip = [];
	trackerPop = -1;
	ularSorotIdx = -1;
	bantuanSisa = 2;
}
if (animState == null) {
	animState = new Map();
	hoverPasang = new Map();
}

// ---------- fungsi kemudahan (easing) ----------
function easeKeluar(t) {
	return 1 - (1 - t) * (1 - t);
}

function easeBalik(t) {
	var c = 1.70158;
	var u = t - 1;
	return 1 + (c + 1) * u * u * u + c * u * u;
}

function easeElastis(t) {
	if (t <= 0) {
		return 0;
	}
	if (t >= 1) {
		return 1;
	}
	return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * 2.0943951) + 1;
}

function easeMantul(t) {
	if (t < 1 / 2.75) {
		return 7.5625 * t * t;
	}
	if (t < 2 / 2.75) {
		t -= 1.5 / 2.75;
		return 7.5625 * t * t + 0.75;
	}
	if (t < 2.5 / 2.75) {
		t -= 2.25 / 2.75;
		return 7.5625 * t * t + 0.9375;
	}
	t -= 2.625 / 2.75;
	return 7.5625 * t * t + 0.984375;
}

// ---------- tween berbasis frame ----------
// sifat = {x:.., y:.., alpha:.., scaleX:.., ...}; lama dalam frame; tunda dalam frame
// ubah dipanggil tiap frame (mis. untuk menghitung angka naik)
function tween(o, sifat, lama, ease = null, tunda = 0, selesai = null, ubah = null) {
	if (o == null) {
		return;
	}
	var ks = [];
	var ke = {};
	var k = null;
	for (k in sifat) {
		ks.push(k);
		ke[k] = sifat[k];
	}
	for (var i = 0; i < tweenList.length; i++) {
		var ex = tweenList[i];
		if (ex.o == o) {
			for (var j = 0; j < ks.length; j++) {
				var p = ex.ks.indexOf(ks[j]);
				if (p >= 0) {
					ex.ks.splice(p, 1);
				}
			}
		}
	}
	tweenList.push({ o: o, ks: ks, ke: ke, dari: null, t: -tunda, lama: Math.max(1, lama), ease: ease, selesai: selesai, ubah: ubah });
}

function hentikanTween(o) {
	for (var i = tweenList.length - 1; i >= 0; i--) {
		if (tweenList[i].o == o) {
			tweenList.splice(i, 1);
		}
	}
}

function perbaruiTween() {
	for (var i = tweenList.length - 1; i >= 0; i--) {
		if (i >= tweenList.length) {
			continue;
		}
		var tw = tweenList[i];
		tw.t++;
		if (tw.t < 0) {
			continue;
		}
		if (tw.dari == null) {
			tw.dari = {};
			for (var a = 0; a < tw.ks.length; a++) {
				tw.dari[tw.ks[a]] = tw.o[tw.ks[a]];
			}
		}
		var u = Math.min(1, tw.t / tw.lama);
		var e = (tw.ease != null) ? tw.ease(u) : u;
		for (var b = 0; b < tw.ks.length; b++) {
			var kk = tw.ks[b];
			tw.o[kk] = tw.dari[kk] + (tw.ke[kk] - tw.dari[kk]) * e;
		}
		if (tw.ubah != null) {
			tw.ubah();
		}
		if (u >= 1) {
			var idx = tweenList.indexOf(tw);
			if (idx >= 0) {
				tweenList.splice(idx, 1);
			}
			if (tw.selesai != null) {
				tw.selesai();
			}
		}
	}
}

// getar objek biasa (tidak dipegang animator)
function getar(o, amp = 9, lama = 18) {
	var x0 = o.x;
	tween(o, { x: x0 + 1 }, lama, function (u) { return Math.sin(u * 38) * amp * (1 - u); });
}

// ---------- animasi objek stage (idle, hover, masuk) ----------
function ambilState(o) {
	var st = animState.get(o);
	if (st == null) {
		var b = o.getBounds(o.parent);
		st = { o: o, bx: o.x, by: o.y, cx: b.x + b.width / 2, cy: b.y + b.height / 2, sx0: o.scaleX, sy0: o.scaleY, r0: o.rotation, a0: o.alpha,
			hov: 1, hovT: 1, tekan: 0, masuk: 1, t0: 0, tundaM: 0, lamaM: 16, jenisM: "", idleY: 0, idleX: 0, idleS: 0, idleR: 0, kec: 0.08,
			fase: Math.random() * 6.28, denyut: 0, ex: 0, pop: 1, rest: false };
		animState.set(o, st);
	}
	return st;
}

function daftarAnim(st) {
	st.rest = false;
	if (animObjek.indexOf(st) < 0) {
		animObjek.push(st);
	}
}

function setMasuk(st, jenis, tunda, lama = 16) {
	st.jenisM = jenis;
	st.tundaM = tunda;
	st.lamaM = lama;
	st.masuk = 0;
	st.t0 = animTik;
	st.o.alpha = 0;
	daftarAnim(st);
}

function animHover(m, kuat = 1.06) {
	if (hoverPasang.has(m)) {
		return;
	}
	hoverPasang.set(m, true);
	var st = ambilState(m);
	m.addEventListener(MouseEvent.ROLL_OVER, function (e) { st.hovT = kuat; daftarAnim(st); });
	m.addEventListener(MouseEvent.ROLL_OUT, function (e) { st.hovT = 1; st.tekan = 0; daftarAnim(st); });
	m.addEventListener(MouseEvent.MOUSE_DOWN, function (e) { st.tekan = 1; daftarAnim(st); });
	m.addEventListener(MouseEvent.MOUSE_UP, function (e) { st.tekan = 0; daftarAnim(st); });
}

function denyutkan(nama, kuat = 0.035) {
	var m = root.getChildByName(nama);
	if (m == null) {
		return;
	}
	var st = ambilState(m);
	st.denyut = kuat;
	daftarAnim(st);
}

function popObjek(o, kuat = 1.25) {
	var st = ambilState(o);
	daftarAnim(st);
	st.pop = kuat;
	tween(st, { pop: 1 }, 20, easeElastis);
}

function getarObjek(o, amp = 9, lama = 20) {
	var st = ambilState(o);
	daftarAnim(st);
	tween(st, { ex: 1 }, lama, function (u) { return Math.sin(u * 38) * amp * (1 - u); }, 0, function () { st.ex = 0; daftarAnim(st); });
}

function perbaruiObjek() {
	for (var i = animObjek.length - 1; i >= 0; i--) {
		var st = animObjek[i];
		var o = st.o;
		if (o == null || o.parent == null) {
			animObjek.splice(i, 1);
			continue;
		}
		st.hov += (st.hovT - st.hov) * 0.28;
		var diam = (st.masuk >= 1 && st.idleY == 0 && st.idleX == 0 && st.idleS == 0 && st.idleR == 0 && st.denyut == 0
			&& Math.abs(st.hov - 1) < 0.002 && st.hovT == 1 && st.tekan == 0 && Math.abs(st.ex) < 0.01 && Math.abs(st.pop - 1) < 0.002);
		if (diam) {
			if (!st.rest) {
				st.rest = true;
				o.x = st.bx;
				o.y = st.by;
				o.scaleX = st.sx0;
				o.scaleY = st.sy0;
				o.rotation = st.r0;
				st.hov = 1;
				st.pop = 1;
			}
			continue;
		}
		var s = st.hov * st.pop * (1 - 0.06 * st.tekan);
		var ox = st.ex;
		var oy = 0;
		var rot = 0;
		if (st.idleY > 0 || st.idleX > 0 || st.idleS > 0 || st.idleR > 0 || st.denyut > 0) {
			var w = animTik * st.kec + st.fase;
			oy += Math.sin(w) * st.idleY;
			ox += Math.cos(w * 0.7) * st.idleX;
			s *= 1 + Math.sin(w * 1.3) * st.idleS;
			rot += Math.sin(w * 0.9) * st.idleR;
			if (st.denyut > 0) {
				s *= 1 + (Math.sin(animTik * 0.16 + st.fase) * 0.5 + 0.5) * st.denyut;
			}
		}
		if (st.masuk < 1) {
			var mt = (animTik - st.t0 - st.tundaM) / st.lamaM;
			var a = 0;
			if (mt < 0) {
				mt = 0;
			}
			if (mt >= 1) {
				mt = 1;
				st.masuk = 1;
			}
			var e1 = easeKeluar(mt);
			if (st.jenisM == "zoom") {
				s *= Math.max(0.01, easeBalik(mt));
				a = Math.min(1, mt * 3);
			} else if (st.jenisM == "naik") {
				oy += (1 - e1) * 50;
				a = Math.min(1, mt * 2.5);
			} else if (st.jenisM == "kiri") {
				ox -= (1 - e1) * 140;
				a = Math.min(1, mt * 2.5);
			} else if (st.jenisM == "jatuh") {
				oy -= (1 - easeMantul(mt)) * 200;
				a = Math.min(1, mt * 4);
			} else {
				a = mt;
			}
			o.alpha = (st.masuk >= 1) ? st.a0 : st.a0 * a;
		}
		s = Math.max(0.01, s);
		var rad = rot * Math.PI / 180;
		var dx = st.bx - st.cx;
		var dy = st.by - st.cy;
		o.x = st.cx + ox + s * (dx * Math.cos(rad) - dy * Math.sin(rad));
		o.y = st.cy + oy + s * (dx * Math.sin(rad) + dy * Math.cos(rad));
		o.scaleX = st.sx0 * s;
		o.scaleY = st.sy0 * s;
		o.rotation = st.r0 + rot;
	}
}

// ---------- partikel ----------
function gambarBentuk(g, bentuk, warna, r) {
	g.clear();
	if (bentuk == "kertas") {
		g.beginFill(warna);
		g.drawRect(-r, -r * 0.5, r * 2, r);
		g.endFill();
	} else if (bentuk == "daun") {
		g.beginFill(warna);
		g.drawEllipse(-r, -r * 0.45, r * 2, r * 0.9);
		g.endFill();
	} else if (bentuk == "gelembung") {
		g.lineStyle(1.5, 0xFFFFFF, 0.8);
		g.beginFill(warna, 0.18);
		g.drawCircle(0, 0, r);
		g.endFill();
		g.lineStyle();
		g.beginFill(0xFFFFFF, 0.7);
		g.drawCircle(-r * 0.35, -r * 0.35, r * 0.2);
		g.endFill();
	} else if (bentuk == "bintang") {
		g.beginFill(warna);
		g.moveTo(0, -r);
		for (var i = 1; i < 10; i++) {
			var rr = (i % 2 == 0) ? r : r * 0.45;
			var an = -Math.PI / 2 + i * Math.PI / 5;
			g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
		}
		g.lineTo(0, -r);
		g.endFill();
	} else if (bentuk == "kunang") {
		g.beginFill(warna, 0.25);
		g.drawCircle(0, 0, r * 2.2);
		g.endFill();
		g.beginFill(warna, 0.9);
		g.drawCircle(0, 0, r * 0.8);
		g.endFill();
	} else {
		g.beginFill(warna);
		g.drawCircle(0, 0, r);
		g.endFill();
	}
}

function tambahPartikel(induk, bentuk, warna, r, x, y, vx, vy, grav, umur, goyang = 0, putar = 0, ambient = false) {
	var s = new Sprite();
	s.mouseEnabled = false;
	gambarBentuk(s.graphics, bentuk, warna, r);
	s.x = x;
	s.y = y;
	induk.addChild(s);
	var p = { s: s, vx: vx, vy: vy, g: grav, umur: umur, hidup: 0, goyang: goyang, putar: putar, fase: Math.random() * 6.28, amb: ambient, kedip: (bentuk == "kunang") };
	partikel.push(p);
	return p;
}

function perbaruiPartikel() {
	for (var i = partikel.length - 1; i >= 0; i--) {
		var p = partikel[i];
		var s = p.s;
		if (s.parent == null) {
			partikel.splice(i, 1);
			continue;
		}
		p.hidup++;
		p.vy += p.g;
		s.x += p.vx + Math.sin(p.hidup * 0.06 + p.fase) * p.goyang;
		s.y += p.vy;
		s.rotation += p.putar;
		if (p.kedip) {
			s.y += Math.cos(p.hidup * 0.045 + p.fase) * 0.5;
			s.alpha = 0.3 + 0.7 * (Math.sin(p.hidup * 0.1 + p.fase) * 0.5 + 0.5);
		}
		if (p.amb) {
			if (p.vy > 0.2 && s.y > 760) {
				s.y = -30;
				s.x = Math.random() * 1280;
			} else if (p.vy < -0.2 && s.y < -40) {
				s.y = 760;
				s.x = Math.random() * 1280;
			} else if (Math.abs(p.vy) <= 0.2) {
				if (p.vx > 0 && s.x > 1320) {
					s.x = -40;
					s.y = 100 + Math.random() * 560;
				} else if (p.vx < 0 && s.x < -40) {
					s.x = 1320;
					s.y = 100 + Math.random() * 560;
				}
			}
		} else {
			if (p.hidup > p.umur - 14) {
				s.alpha = Math.max(0, (p.umur - p.hidup) / 14);
			}
			if (p.hidup >= p.umur) {
				s.parent.removeChild(s);
				partikel.splice(i, 1);
			}
		}
	}
}

function buatLapPartikel() {
	if (layar == null) {
		return;
	}
	lapPartikel = new Sprite();
	lapPartikel.mouseEnabled = false;
	lapPartikel.mouseChildren = false;
	layar.addChildAt(lapPartikel, 0);
}

function sebar(bentuk, warna, n, r, vx, vy, goyang, putar, alfa) {
	for (var i = 0; i < n; i++) {
		var p = tambahPartikel(lapPartikel, bentuk, warna, r * (0.6 + Math.random() * 0.8), Math.random() * 1280, Math.random() * 720,
			vx * (0.6 + Math.random() * 0.8), vy * (0.6 + Math.random() * 0.8), 0, 0, goyang, putar * (Math.random() * 2 - 1), true);
		p.s.alpha = alfa * (0.6 + Math.random() * 0.4);
	}
}

// suasana latar bergerak sesuai tempat: kunang-kunang, serbuk sari, gelembung, debu, salju
function mulaiAmbient(tema) {
	if (lapPartikel == null) {
		return;
	}
	if (tema == "salju") {
		sebar("bulat", 0xFFFFFF, 40, 3.2, 0, 1.3, 0.7, 0, 0.8);
	} else if (tema == "laut") {
		sebar("gelembung", 0xBFEFFF, 24, 9, 0, -1.0, 0.6, 0, 0.9);
	} else if (tema == "hutan") {
		sebar("kunang", 0xDCE775, 16, 4, 0.25, 0, 0.3, 0, 1);
		sebar("daun", 0xA5D6A7, 10, 7, 0.3, 1.0, 0.9, 3, 0.8);
	} else if (tema == "serbuk") {
		sebar("bulat", 0xFFF59D, 26, 3, 0.8, 0.5, 0.5, 0, 0.8);
		sebar("daun", 0x9CCC65, 8, 7, 1.0, 0.9, 0.9, 3, 0.8);
	} else if (tema == "debu") {
		sebar("bulat", 0xFFCC80, 30, 2.6, 1.1, 0.1, 0.4, 0, 0.6);
	} else {
		sebar("kunang", 0xFFD54F, 18, 4, 0.25, 0, 0.3, 0, 1);
	}
}

function ledakan(x, y, n, warna, bentuk = "bintang") {
	if (layar == null) {
		return;
	}
	for (var i = 0; i < n; i++) {
		var an = Math.random() * Math.PI * 2;
		var kc = 2 + Math.random() * 5;
		tambahPartikel(layar, bentuk, warna[i % warna.length], 4 + Math.random() * 6, x, y, Math.cos(an) * kc, Math.sin(an) * kc - 2, 0.25, 26 + int(Math.random() * 16), 0, (Math.random() - 0.5) * 12);
	}
}

function konfeti(jumlah) {
	if (layar == null) {
		return;
	}
	var w = [0xE8A317, 0x4CAF50, 0xFFFFFF, 0xEF5350, 0x42A5F5, 0xFFEE58];
	for (var i = 0; i < jumlah; i++) {
		tambahPartikel(layar, "kertas", w[i % w.length], 5 + Math.random() * 4, Math.random() * 1280, -20 - Math.random() * 300, 0, 2 + Math.random() * 3, 0.02, 150 + int(Math.random() * 60), 1.2, (Math.random() - 0.5) * 14);
	}
}

// teks yang naik lalu hilang (mis. "Beruntun x3!", nama makhluk yang dimakan)
function teksMelayang(isi, x, y, warna = 0xFFFFFF) {
	if (layar == null) {
		return;
	}
	var tf = teks(layar, isi, 30, warna, x - 160, y, 320, true, "center");
	tf.filters = [new GlowFilter(0x000000, 0.8, 4, 4, 3, 2)];
	tween(tf, { y: y - 70, alpha: 0 }, 40, easeKeluar, 0, function () {
		if (tf.parent != null) {
			tf.parent.removeChild(tf);
		}
	});
}

function kilatLayar(warna, alfa = 0.35) {
	if (layar == null) {
		return;
	}
	var k = new Sprite();
	k.mouseEnabled = false;
	k.graphics.beginFill(warna, alfa);
	k.graphics.drawRect(0, 0, 1280, 720);
	k.graphics.endFill();
	layar.addChild(k);
	tween(k, { alpha: 0 }, 12, null, 0, function () {
		if (k.parent != null) {
			k.parent.removeChild(k);
		}
	});
}

// sorot berdenyut pada satu objek selama beberapa frame (dipakai untuk petunjuk)
function sorotKedip(o, frame, warna = 0xFFF176) {
	if (o == null) {
		return;
	}
	for (var i = 0; i < kedipList.length; i++) {
		if (kedipList[i].o == o) {
			kedipList[i].sisa = frame;
			return;
		}
	}
	kedipList.push({ o: o, sisa: frame, warna: warna });
}

function perbaruiKedip() {
	for (var i = kedipList.length - 1; i >= 0; i--) {
		var k = kedipList[i];
		if (k.o.parent == null) {
			kedipList.splice(i, 1);
			continue;
		}
		k.sisa--;
		if (k.sisa <= 0) {
			k.o.filters = [];
			kedipList.splice(i, 1);
		} else {
			var kuat = 8 + 10 * (Math.sin(animTik * 0.3) * 0.5 + 0.5);
			k.o.filters = [new GlowFilter(k.warna, 1, kuat, kuat, 3, 2)];
		}
	}
}

function animReset() {
	if (layar != null) {
		layar.x = 0;
		layar.y = 0;
	}
	tweenList = [];
	partikel = [];
	animObjek = [];
	kedipList = [];
	lapPartikel = null;
	penunjukPeta = null;
	trackerChip = [];
	slotSorotIdx = -1;
	levelMasukKunci = false;
	ularSorotIdx = -1;
	ularSorotSisa = 0;
}

// ---------- MASKOT "HOO" (burung hantu detektif) ----------
// Digambar lewat kode. Mode kecil = menempel di pojok kanan bawah, mode besar = tampil dengan gelembung bicara.
// Klik maskot = minta bantuan sesuai layar yang sedang dibuka.
var maskot = null;
var mTubuh = null;
var mKepala = null;
var mMataK = null;
var mMataR = null;
var mParuhBawah = null;
var mSayapK = null;
var mSayapR = null;
var mTopi = null;
var mBubble = null;
var mTf = null;
var mSuasana = null;
var mSuasanaSisa = 0;
var mTeksPenuh = null;
var mTeksIdx = 0;
var mTeksTampil = 0;
var mLamaTampil = 0;
var mBesar = false;
var mKedipSisa = 0;
var mKedipTunggu = 0;
var mLompat = 0;
var mTerakhirTeks = null;
var mTerakhirSuasana = null;

function buatMata() {
	var m = new Sprite();
	m.graphics.lineStyle(2, 0x5D4037);
	m.graphics.beginFill(0xFFFFFF);
	m.graphics.drawCircle(0, 0, 16);
	m.graphics.endFill();
	var p = new Sprite();
	p.graphics.beginFill(0x1E2B22);
	p.graphics.drawCircle(0, 0, 8);
	p.graphics.endFill();
	p.graphics.beginFill(0xFFFFFF);
	p.graphics.drawCircle(-3, -3, 2.5);
	p.graphics.endFill();
	m.addChild(p);
	return m;
}

function maskotMuat() {
	if (maskot != null) {
		return;
	}
	maskot = new Sprite();
	maskot.name = "maskot";
	maskot.buttonMode = true;
	maskot.mouseChildren = false;
	mTubuh = new Sprite();
	maskot.addChild(mTubuh);
	var g = null;
	var kaki = new Sprite();
	g = kaki.graphics;
	g.beginFill(0xFFB300);
	g.drawEllipse(-30, -10, 22, 12);
	g.drawEllipse(8, -10, 22, 12);
	g.endFill();
	mTubuh.addChild(kaki);
	var badan = new Sprite();
	g = badan.graphics;
	g.beginFill(0x8D6E63);
	g.drawEllipse(-48, -118, 96, 112);
	g.endFill();
	g.beginFill(0xFFE0B2);
	g.drawEllipse(-32, -100, 64, 82);
	g.endFill();
	g.lineStyle(2, 0xD7B98E);
	for (var r = 0; r < 3; r++) {
		g.moveTo(-14, -82 + r * 20);
		g.lineTo(0, -74 + r * 20);
		g.lineTo(14, -82 + r * 20);
	}
	mTubuh.addChild(badan);
	mSayapK = new Sprite();
	g = mSayapK.graphics;
	g.beginFill(0x6D4C41);
	g.drawEllipse(-13, 0, 26, 62);
	g.endFill();
	mSayapK.x = -46;
	mSayapK.y = -100;
	mSayapK.rotation = 8;
	mTubuh.addChild(mSayapK);
	mSayapR = new Sprite();
	g = mSayapR.graphics;
	g.beginFill(0x6D4C41);
	g.drawEllipse(-13, 0, 26, 62);
	g.endFill();
	g.lineStyle(5, 0x5D4037);
	g.beginFill(0xCFE8F3, 0.55);
	g.drawCircle(4, 70, 18);
	g.endFill();
	g.moveTo(16, 83);
	g.lineTo(30, 98);
	mSayapR.x = 46;
	mSayapR.y = -100;
	mSayapR.rotation = -8;
	mTubuh.addChild(mSayapR);
	mKepala = new Sprite();
	g = mKepala.graphics;
	g.beginFill(0x8D6E63);
	g.drawEllipse(-46, -168, 92, 80);
	g.endFill();
	g.beginFill(0x6D4C41);
	g.moveTo(-40, -150);
	g.lineTo(-44, -182);
	g.lineTo(-18, -166);
	g.lineTo(-40, -150);
	g.moveTo(40, -150);
	g.lineTo(44, -182);
	g.lineTo(18, -166);
	g.lineTo(40, -150);
	g.endFill();
	g.beginFill(0xFFE0B2);
	g.drawEllipse(-38, -156, 76, 56);
	g.endFill();
	g.beginFill(0xFF9800);
	g.moveTo(-8, -122);
	g.lineTo(8, -122);
	g.lineTo(0, -104);
	g.lineTo(-8, -122);
	g.endFill();
	mMataK = buatMata();
	mMataK.x = -19;
	mMataK.y = -130;
	mKepala.addChild(mMataK);
	mMataR = buatMata();
	mMataR.x = 19;
	mMataR.y = -130;
	mKepala.addChild(mMataR);
	mParuhBawah = new Sprite();
	g = mParuhBawah.graphics;
	g.beginFill(0xF57C00);
	g.moveTo(-6, 0);
	g.lineTo(6, 0);
	g.lineTo(0, 10);
	g.lineTo(-6, 0);
	g.endFill();
	mParuhBawah.y = -112;
	mKepala.addChild(mParuhBawah);
	mTubuh.addChild(mKepala);
	mTopi = new Sprite();
	g = mTopi.graphics;
	g.beginFill(0x4E342E);
	g.drawEllipse(-52, -6, 104, 14);
	g.endFill();
	g.beginFill(0x6D4C41);
	g.drawRoundRect(-30, -34, 60, 32, 12, 12);
	g.endFill();
	g.beginFill(0xE8A317);
	g.drawRect(-30, -10, 60, 8);
	g.endFill();
	mTopi.y = -168;
	mTubuh.addChild(mTopi);

	mBubble = new Sprite();
	mBubble.name = "maskotBubble";
	mBubble.mouseEnabled = false;
	mBubble.mouseChildren = false;
	mTf = new TextField();
	var tfm = new TextFormat("Calibri", 22, 0x1E2B22);
	tfm.leading = 2;
	mTf.defaultTextFormat = tfm;
	mTf.width = 480;
	mTf.wordWrap = true;
	mTf.selectable = false;
	mTf.mouseEnabled = false;
	mBubble.addChild(mTf);

	mSuasana = "diam";
	mTeksPenuh = "";
	mTeksIdx = 0;
	mKedipTunggu = 70;
	maskot.x = 1240;
	maskot.y = 714;
	maskot.scaleX = 0.42;
	maskot.scaleY = 0.42;
	maskot.addEventListener(MouseEvent.CLICK, klikMaskot);
	// maskot ditaruh di STAGE (bukan di timeline utama) supaya urutan tampilan timeline tidak terganggu
	if (stage != null) {
		maskotKeStage();
	} else {
		root.addEventListener(Event.ADDED_TO_STAGE, maskotTambahStage);
	}
}

function maskotTambahStage(e) {
	root.removeEventListener(Event.ADDED_TO_STAGE, maskotTambahStage);
	maskotKeStage();
}

function maskotKeStage() {
	stage.addChild(maskot);
	stage.removeEventListener(MouseEvent.MOUSE_DOWN, klikLuarMaskot);
	stage.addEventListener(MouseEvent.MOUSE_DOWN, klikLuarMaskot);
	stage.removeEventListener(KeyboardEvent.KEY_DOWN, tombolEnter);
	stage.addEventListener(KeyboardEvent.KEY_DOWN, tombolEnter);
}

// klik di mana pun selain maskot (termasuk tombol Enter/Mulai/Masuk) = gelembung tutup, maskot mengecil ke pojok
function klikLuarMaskot(e) {
	if (maskot == null || mBubble == null || mBubble.parent == null) {
		return;
	}
	var t = e.target;
	if (t != null && (t == maskot || maskot.contains(t))) {
		return;
	}
	maskotTutupBubble();
}

// menekan tombol Enter pada keyboard juga membuat maskot mengecil
function tombolEnter(e) {
	if (e.keyCode == 13) {
		maskotTutupBubble();
	}
}

function maskotAtas() {
	maskotMuat();
	if (stage == null || maskot.parent != stage) {
		return;
	}
	if (mBubble.parent == stage) {
		stage.setChildIndex(mBubble, stage.numChildren - 1);
	}
	stage.setChildIndex(maskot, stage.numChildren - 1);
}

function maskotBesar(besar) {
	maskotMuat();
	// saat Game Rantai berjalan Hoo tetap kecil, supaya tidak menutupi tombol panah di layar (penting di HP)
	if (besar && sesuai("Ular") && root.currentFrameLabel != null && root.currentFrameLabel.indexOf("main") == 0) {
		besar = false;
	}
	if (mBesar == besar) {
		return;
	}
	mBesar = besar;
	if (besar) {
		tween(maskot, { x: 1170, y: 716, scaleX: 0.9, scaleY: 0.9 }, 12, easeBalik);
	} else {
		tween(maskot, { x: 1240, y: 714, scaleX: 0.42, scaleY: 0.42 }, 12, easeKeluar);
	}
}

// tampilkan gelembung. suasana: bicara, senang, sedih. lama (frame) 0 = otomatis dari panjang teks
function maskotBicara(isi, suasana = "bicara", lama = 0, ulang = false) {
	maskotMuat();
	maskotBesar(true);
	if (!ulang) {
		mTerakhirTeks = isi;
		mTerakhirSuasana = suasana;
	}
	mSuasana = suasana;
	mSuasanaSisa = (suasana == "bicara") ? 0 : 60;
	mLompat = 0;
	mTeksPenuh = isi;
	mTeksIdx = 0;
	mTeksTampil = -1;
	// setelah seluruh teks muncul, beri jeda baca sebentar lalu maskot mengecil sendiri
	mLamaTampil = Math.max(50, Math.min(110, 40 + int(isi.length * 0.5)));
	// di layar soal, gelembung dipindah ke bawah kotak jawaban supaya tidak menutupi pilihan
	var dilayarSoal = (sesuai("Level") && root.currentFrameLabel != null && root.currentFrameLabel.indexOf("soal") == 0);
	var lebar = dilayarSoal ? 360 : 520;
	var bawah = dilayarSoal ? 714 : 598;
	// MEDALI: di layar Akhir gelembung ditaruh di atas panel koleksi supaya medali dan lencana tetap terlihat
	var diAkhir = sesuai("Akhir");
	if (diAkhir) {
		lebar = 350;
		bawah = 264;
	}
	mTf.width = lebar - 40;
	mTf.text = isi;
	var tinggi = mTf.textHeight + 30;
	mTf.text = "";
	mTf.x = -lebar + 20;
	mTf.y = -tinggi + 14;
	var g = mBubble.graphics;
	g.clear();
	g.lineStyle(3, 0xE8A317);
	g.beginFill(0xFFFFFF, 0.97);
	g.drawRoundRect(-lebar, -tinggi, lebar, tinggi, 26, 26);
	g.endFill();
	g.lineStyle();
	g.beginFill(0xFFFFFF, 0.97);
	if (diAkhir) {
		// ekor gelembung menunjuk ke bawah, ke arah Hoo
		g.moveTo(-74, -2);
		g.lineTo(-34, -2);
		g.lineTo(-10, 30);
		g.lineTo(-74, -2);
	} else {
		g.moveTo(-2, -48);
		g.lineTo(-2, -16);
		g.lineTo(20, -32);
		g.lineTo(-2, -48);
	}
	g.endFill();
	mBubble.x = 1128;
	mBubble.y = bawah;
	mBubble.alpha = 0;
	if (mBubble.parent == null && stage != null) {
		stage.addChild(mBubble);
	}
	hentikanTween(mBubble);
	tween(mBubble, { alpha: 1 }, 8, easeKeluar);
	maskotAtas();
	mainkan("pop", 0.6);
}

function maskotTutupBubble() {
	if (mBubble == null || mBubble.parent == null) {
		return;
	}
	mLamaTampil = 0;
	mTeksIdx = mTeksPenuh.length;
	tween(mBubble, { alpha: 0 }, 8, easeKeluar, 0, function () {
		if (mBubble.parent != null) {
			mBubble.parent.removeChild(mBubble);
		}
	});
	maskotBesar(false);
	if (mSuasana == "bicara") {
		mSuasana = "diam";
	}
}

// reaksi singkat tanpa gelembung (dipakai saat game cepat, mis. Game Rantai)
function maskotReaksi(suasana) {
	maskotMuat();
	mSuasana = suasana;
	mSuasanaSisa = 50;
	mLompat = 0;
}

function maskotDiam() {
	if (mBubble != null && mBubble.parent != null) {
		maskotTutupBubble();
	}
}

function perbaruiMaskot() {
	if (maskot == null || stage == null) {
		return;
	}
	var bob = Math.sin(animTik * 0.09) * 2.5;
	var kepak = 0;
	var topi = Math.sin(animTik * 0.05) * 2;
	if (mSuasanaSisa > 0) {
		mSuasanaSisa--;
		if (mSuasanaSisa == 0 && mSuasana != "bicara") {
			mSuasana = "diam";
		}
	}
	if (mSuasana == "senang") {
		mLompat = Math.min(1, mLompat + 0.034);
		bob -= Math.abs(Math.sin(mLompat * Math.PI * 3)) * 26 * (1 - mLompat);
		kepak = Math.sin(animTik * 0.7) * 30 * (1 - mLompat * 0.5);
		topi = 10;
	} else if (mSuasana == "sedih") {
		bob += 4;
		topi = -14;
		kepak = -6;
	}
	mTubuh.y = bob;
	mTopi.rotation = topi;
	mSayapK.rotation = 8 + Math.sin(animTik * 0.12) * 3 - kepak;
	mSayapR.rotation = -8 - Math.sin(animTik * 0.12) * 3 + kepak;

	// mata mengikuti kursor, berkedip acak
	var skala = maskot.scaleY;
	var hx = maskot.x;
	var hy = maskot.y - 128 * skala;
	var dx = stage.mouseX - hx;
	var dy = stage.mouseY - hy;
	var jr = Math.sqrt(dx * dx + dy * dy);
	var tx = 0;
	var ty = 0;
	if (jr > 1) {
		var kk = Math.min(1, jr / 220) * 5;
		tx = dx / jr * kk;
		ty = dy / jr * kk;
	}
	var pk = mMataK.getChildAt(0);
	var pr = mMataR.getChildAt(0);
	pk.x += (tx - pk.x) * 0.3;
	pk.y += (ty - pk.y) * 0.3;
	pr.x = pk.x;
	pr.y = pk.y;
	if (mKedipSisa > 0) {
		mKedipSisa--;
		var f = Math.abs(mKedipSisa - 3) / 3;
		mMataK.scaleY = Math.max(0.12, f);
		mMataR.scaleY = mMataK.scaleY;
	} else {
		mMataK.scaleY = 1;
		mMataR.scaleY = 1;
		mKedipTunggu--;
		if (mKedipTunggu <= 0) {
			mKedipSisa = 6;
			mKedipTunggu = 60 + int(Math.random() * 110);
		}
	}

	// efek mengetik pada gelembung dan paruh yang bergerak saat bicara
	var bicara = false;
	if (mBubble != null && mBubble.parent != null) {
		if (mTeksIdx < mTeksPenuh.length) {
			mTeksIdx += 1.6;
			bicara = true;
			var n = int(Math.min(mTeksIdx, mTeksPenuh.length));
			if (n != mTeksTampil) {
				mTeksTampil = n;
				mTf.text = mTeksPenuh.substr(0, n);
			}
		} else if (mLamaTampil > 0) {
			mLamaTampil--;
			if (mLamaTampil == 0) {
				maskotTutupBubble();
			}
		}
	}
	mParuhBawah.scaleY = bicara ? 1 + 0.7 * Math.abs(Math.sin(animTik * 0.8)) : 1;
}

function klikMaskot(e) {
	mainkan("klik");
	if (mBubble.parent != null) {
		if (mTeksIdx < mTeksPenuh.length) {
			mTeksIdx = mTeksPenuh.length;      // klik saat sedang mengetik = tampilkan semua teks
		} else {
			maskotBantuan();                   // klik saat teks sudah penuh = minta bantuan sesuai layar
		}
		return;
	}
	// maskot sedang kecil: klik = tampilkan lagi percakapan terakhir
	if (mTerakhirTeks != null && mTerakhirTeks != "") {
		maskotBicara(mTerakhirTeks, mTerakhirSuasana, 0, true);
	} else {
		maskotBantuan();
	}
}

// ---------- pengait tiap scene ----------
function temaScene(adegan, lb) {
	if (adegan.indexOf("Level") == 0) {
		if (lb == "selidiki" || lb == "papan" || lb == "endingBaik" || lb == "endingBuruk") {
			var tm = ["serbuk", "hutan", "laut", "debu", "salju"];
			return tm[levelAktif];
		}
		return "";
	}
	if (adegan == "Ular") {
		if (lb != null && lb.indexOf("main") == 0) {
			return "";
		}
		return "kunang";
	}
	return "kunang";
}

function jadwalMasuk() {
	root.removeEventListener(Event.ENTER_FRAME, jalankanMasuk);
	root.addEventListener(Event.ENTER_FRAME, jalankanMasuk);
}

function jalankanMasuk(e) {
	root.removeEventListener(Event.ENTER_FRAME, jalankanMasuk);
	animaMasuk();
}

// dipanggil 1 frame setelah bersihkan(), saat semua objek stage dan isi wadah sudah siap
function animaMasuk() {
	var adegan = root.currentScene.name;
	var lb = root.currentFrameLabel;
	var urut = 0;
	var batasJudul = (adegan == "Menu") ? 140 : 100;
	for (var i = 0; i < root.numChildren; i++) {
		var c = root.getChildAt(i);
		var nm = c.name;
		if (nm == "wadah" || nm == "latar" || nm == "maskot" || nm == "maskotBubble" || nm == "btnSuara") {
			continue;
		}
		var st = null;
		if (adegan != "Menu" && c instanceof StaticText && c.text == "Detektif Alam") {
			root.removeChild(c);     // sisa judul Menu tidak boleh ikut ke scene lain
			i--;
			continue;
		}
		if (c instanceof StaticText) {
			st = ambilState(c);
			if (c.y < batasJudul) {
				setMasuk(st, "jatuh", 0, 26);
				if (adegan == "Menu") {
					st.idleY = 4;
					st.kec = 0.07;
				}
			} else {
				setMasuk(st, "naik", 4 + urut * 3, 16);
				urut++;
			}
		} else if (c instanceof MovieClip) {
			if (nm.indexOf("btn") == 0) {
				st = ambilState(c);
				setMasuk(st, "zoom", 8 + urut * 4, 18);
				var cta = (nm == "btnMulai" || nm == "btnMasuk" || nm == "btnPapan" || nm == "btnPeriksa" || nm == "btnLanjut" || nm == "btnMain");
				if (cta && c.visible && c.alpha >= 0.99) {
					st.denyut = 0.035;
				}
				urut++;
			} else if (nm.indexOf("obj") == 0) {
				st = ambilState(c);
				st.idleY = 5 + Math.random() * 3;
				st.idleS = 0.012;
				st.idleR = 1.2;
				st.kec = 0.06 + Math.random() * 0.03;
				setMasuk(st, "zoom", 6 + urut * 5, 20);
				urut++;
			} else if (nm.indexOf("lvl") == 0) {
				st = ambilState(c);
				if (c.alpha >= 0.99) {
					st.idleY = 6;
					st.idleR = 0.8;
					st.kec = 0.05 + Math.random() * 0.02;
				}
				setMasuk(st, "naik", 4 + urut * 6, 20);
				urut++;
			} else if (nm.indexOf("opsi") == 0 || nm.indexOf("kotak") == 0) {
				st = ambilState(c);
				setMasuk(st, "kiri", 4 + urut * 5, 16);
				urut++;
			} else if (nm == "dekor") {
				st = ambilState(c);
				st.idleY = 7;
				st.idleS = 0.015;
				st.kec = 0.05;
				daftarAnim(st);
			} else if (nm.indexOf("chip") == 0 && c.visible) {
				var y0 = c.y;
				c.y = y0 + 40;
				c.alpha = 0;
				tween(c, { y: y0, alpha: 1 }, 16, easeBalik, 6 + urut * 4);
				urut++;
			}
		}
	}
	buatLapPartikel();
	var tema = temaScene(adegan, lb);
	if (tema != "") {
		mulaiAmbient(tema);
	}
	maskotSambut(adegan, lb);
}

// ---------- maskot menyambut di tiap layar ----------
function totalBintang() {
	var t = 0;
	for (var i = 0; i < 5; i++) {
		t += lagu.data.bintang[i];
	}
	return t;
}

function rantaiTeks(lv) {
	var d = DATA[lv];
	var hasil = [];
	for (var i = 0; i < d.jalur.length; i++) {
		var nama = [];
		for (var j = 0; j < d.jalur[i].length; j++) {
			nama.push(d.n[d.jalur[i][j]]);
		}
		hasil.push(nama.join(" \u2192 "));
	}
	return hasil.join(". Jalur lain: ");
}

function maskotSambut(adegan, lb) {
	maskotMuat();
	maskotAtas();
	mTerakhirTeks = "";
	hintKe = 0;
	if (adegan == "Menu") {
		if (!sapaMenu) {
			sapaMenu = true;
			maskotBicara("Halo, aku Hoo, burung hantu detektif! Ayo selidiki rantai makanan bersamaku. Klik aku kapan saja kalau butuh bantuan.", "senang");
		} else {
			maskotDiam();
		}
	} else if (adegan == "Petunjuk" || adegan == "Identitas") {
		maskotDiam();     // layar ini sudah berisi penjelasan; klik Hoo kalau butuh bantuan
	} else if (adegan == "Peta") {
		var tb = totalBintang();
		if (tb == 0) {
			maskotBicara("Pilih habitat pertama. Ikuti panah kuning yang melompat-lompat!", "bicara", 110);
		} else {
			maskotDiam();
		}
	} else if (adegan.indexOf("Level") == 0) {
		if (lb == "selidiki") {
			if (hitungDitemukan() == 0 && levelAktif == 4) {
				maskotBicara("Di kutub, mulailah dari alga es di bawah es. Krill itu hewan kecil mirip udang. Klik tiap makhluk, minimal " + ambangPapan() + " petunjuk.");
			} else if (hitungDitemukan() == 0) {
				maskotBicara("Baca misinya, lalu klik makhluk yang bersinar untuk mencari petunjuk. Temukan minimal " + ambangPapan() + " petunjuk supaya Papan Bukti terbuka.");
			} else {
				maskotDiam();
			}
		} else if (lb == "papan") {
			maskotBicara("Susun rantai makanan dari produsen sampai konsumen puncak. Seret petunjuk ke kotak. Klik aku kalau butuh bantuan.");
		} else if (lb != null && lb.indexOf("soal") == 0) {
			if (soalKe == 0) {
				maskotBicara("Pikirkan baik-baik, lalu tekan Jawab. Klik aku untuk menghapus 2 jawaban salah (sisa " + bantuanSisa + ").");
			}
		} else if (lb == "endingBaik") {
			maskotBicara("Rantai makanan terjaga! Ingat urutannya: " + rantaiTeks(levelAktif) + ".", "senang", 200);
			konfeti(50);
			animasiBintang(lagu.data.bintang[levelAktif]);
		} else if (lb == "endingBuruk") {
			maskotBicara("Jangan menyerah, Detektif. Urutan yang benar: " + rantaiTeks(levelAktif) + ". Coba lagi ya!", "sedih", 200);
			animasiBintang(lagu.data.bintang[levelAktif]);
		}
	} else if (adegan == "Ular") {
		if (lb == "pilih") {
			maskotBicara("Pilih habitat. Kamu akan menjadi hewan di rantai makanan: kejar mangsamu, lalu berubah jadi pemangsanya!");
		} else if (lb != null && lb.indexOf("main") == 0) {
			maskotBicara("Tahan tombol panah atau sentuh arena untuk berjalan. Tangkap semua mangsamu, lalu kamu berubah jadi pemangsa berikutnya!", "bicara", 110);
		} else if (lb == "hasil") {
			if (ularMenang) {
				maskotBicara("Hebat! Kamu sudah menjadi setiap hewan di rantai makanan.", "senang");
				konfeti(50);
			} else {
				maskotBicara("Tidak apa-apa. Coba tingkat Mudah, lalu tangkap semua mangsamu sebelum waktu habis.", "sedih");
			}
		}
	} else if (adegan == "Akhir") {
		maskotBicara("Laporan lengkap! Kamu mengumpulkan " + totalBintang() + " dari 15 bintang dan " + jumlahMedali() + " dari 5 medali. Klik medali untuk melihat syaratnya.", "senang", 200);
		konfeti(70);
	}
}

// ---------- bantuan saat maskot diklik ----------
function maskotBantuan() {
	var adegan = root.currentScene.name;
	var lb = root.currentFrameLabel;
	if (adegan.indexOf("Level") == 0) {
		bantuanLevel(lb);
	} else if (adegan == "Ular") {
		bantuanUlar(lb);
	} else if (adegan == "Peta") {
		maskotBicara("Klik kartu habitat yang belum terkunci. Panah kuning menunjukkan habitat yang sebaiknya kamu mainkan berikutnya.");
	} else if (adegan == "Akhir") {
		maskotBicara("Klik medali atau lencana untuk melihat syarat mendapatkannya.");
	} else if (adegan == "Menu") {
		maskotBicara("Tekan Mulai, isi namamu, lalu pilih habitat di peta. Aku akan menemanimu!");
	} else {
		maskotBicara("Aku Hoo! Klik aku di layar mana pun kalau kamu butuh bantuan.");
	}
}

function bantuanLevel(lb) {
	var d = DATA[levelAktif];
	if (lb == "selidiki") {
		var p = ambilPetunjuk();
		var belum = -1;
		for (var i = 0; i < d.n.length; i++) {
			if (p[i] != true) {
				belum = i;
				break;
			}
		}
		if (belum < 0) {
			maskotBicara("Semua petunjuk sudah lengkap! Tekan Papan Bukti untuk menyusun rantai makanan.", "senang");
			sorotKedip(root.getChildByName("btnPapan"), 90);
		} else {
			maskotBicara("Masih ada makhluk yang belum kamu periksa. Coba klik yang bersinar itu!");
			sorotKedip(root.getChildByName("obj" + belum), 90);
		}
	} else if (lb == "papan") {
		hintKe++;
		if (kunciPapan) {
			maskotBicara("Papan sudah diperiksa. Tekan Lanjut untuk ke kuis!");
			return;
		}
		var k = -1;
		for (var j = 0; j < isi.length; j++) {
			if (isi[j] == -1) {
				k = j;
				break;
			}
		}
		if (k < 0) {
			maskotBicara("Semua kotak sudah terisi. Kalau kamu yakin, tekan Periksa!");
			sorotKedip(root.getChildByName("btnPeriksa"), 90);
		} else if (hintKe == 1) {
			maskotBicara("Mulai dari produsen, yaitu makhluk yang membuat makanannya sendiri. Panah berarti \"dimakan oleh\". Klik aku lagi kalau masih bingung.");
		} else if (hintKe == 2) {
			maskotBicara("Kotak nomor " + (k + 1) + " masih kosong. Pikirkan siapa yang cocok di sini.");
			sorotKedip(root.getChildByName("slot" + k), 90);
		} else {
			var pt = ambilPetunjuk();
			var cp = root.getChildByName("chip" + k);
			if (pt[k] == true && cp != null) {
				maskotBicara("Petunjuk yang bersinar itu cocok untuk kotak nomor " + (k + 1) + ".");
				sorotKedip(cp, 90, 0xFFFFFF);
			} else {
				maskotBicara("Petunjuk untuk kotak nomor " + (k + 1) + " belum kamu temukan. Kembali ke penyelidikan dulu ya.");
			}
		}
	} else if (lb != null && lb.indexOf("soal") == 0) {
		limaPuluh();
	} else {
		maskotBicara("Tekan Lanjut untuk meneruskan petualangan, atau Ulang untuk mencoba ending lain.");
	}
}

function bantuanUlar(lb) {
	if (lb != null && lb.indexOf("main") == 0) {
		var d = DATA[ularLevel];
		var target = -1;
		for (var i = 0; i < ularJalurHidup.length; i++) {
			if (ularJalurHidup[i].length > ularLangkah) {
				target = ularJalurHidup[i][ularLangkah];
				break;
			}
		}
		if (target >= 0) {
			ularSorotIdx = target;
			ularSorotSisa = 90;
			maskotBicara("Kamu " + d.n[idxPemain()] + ". Kejar " + d.n[target] + ", yang berkedip merah itu!", "bicara", 80);
		}
	} else {
		maskotBicara("Jadilah tiap hewan di rantai makanan: kejar mangsamu, lalu berubah jadi pemangsanya.");
	}
}

// ---------- kuis: bantuan 50:50, umpan balik, penjelasan ----------
function teksOpsi(idx) {
	var awal = "ABCD".charAt(idx) + ".";
	for (var i = 0; i < root.numChildren; i++) {
		var c = root.getChildAt(i);
		if (c instanceof StaticText) {
			var t = c.text;
			t = t.replace(/^\s+|\s+$/g, "");
			if (t.indexOf(awal) == 0) {
				return t.substr(2).replace(/^\s+|\s+$/g, "");
			}
		}
	}
	return "";
}

function limaPuluh() {
	if (jawabTertunda) {
		return;
	}
	if (lpTerpakai) {
		maskotBicara("Bantuan untuk soal ini sudah dipakai. Percayai analisismu, Detektif!");
		return;
	}
	if (bantuanSisa <= 0) {
		maskotBicara("Bantuan di level ini sudah habis. Kamu pasti bisa!");
		return;
	}
	lpTerpakai = true;
	bantuanSisa--;
	var benar = DATA[levelAktif].benar[soalKe];
	var salah = [];
	for (var k = 0; k < 4; k++) {
		if (k != benar) {
			salah.push(k);
		}
	}
	salah.sort(function (a, b) { return Math.random() < 0.5 ? -1 : 1; });
	for (var j = 0; j < 2; j++) {
		var m = root.getChildByName("opsi" + salah[j]);
		if (m != null) {
			m.alpha = 0.2;
			m.filters = [];
			m.mouseEnabled = false;
			if (pilihan == salah[j]) {
				pilihan = -1;
			}
		}
	}
	maskotBicara("Dua jawaban yang salah sudah kuhapus! Bantuan tersisa " + bantuanSisa + " di level ini.", "senang");
}

function umpanBalikSoal(benar) {
	var c = DATA[levelAktif].benar[soalKe];
	for (var k = 0; k < 4; k++) {
		var m = root.getChildByName("opsi" + k);
		if (m == null) {
			continue;
		}
		m.mouseEnabled = false;
		if (k == c) {
			m.alpha = 1;
			m.filters = [new GlowFilter(0x4CAF50, 1, 18, 18, 3, 2)];
			popObjek(m, 1.08);
		} else if (k == pilihan) {
			m.alpha = 1;
			m.filters = [new GlowFilter(0xEF5350, 1, 18, 18, 3, 2)];
			getarObjek(m, 10, 22);
		} else {
			m.alpha = 0.3;
		}
	}
	var mo = root.getChildByName("opsi" + c);
	if (benar) {
		streak++;
		if (mo != null) {
			ledakan(mo.x + mo.width / 2, mo.y + mo.height / 2, 18, [0xE8A317, 0x4CAF50, 0xFFFFFF]);
		}
		var pujian = ["Benar sekali!", "Hebat, Detektif!", "Tepat sekali!", "Analisis yang bagus!"];
		var psn = pujian[int(Math.random() * pujian.length)];
		if (streak >= 2) {
			psn += " Jawaban benar beruntun x" + streak + "!";
			teksMelayang("Beruntun x" + streak + "!", 640, 130, 0xFFD54F);
		}
		maskotBicara(psn, "senang", 80);
	} else {
		streak = 0;
		kilatLayar(0xEF5350, 0.18);
		var tj = teksOpsi(c);
		maskotBicara("Belum tepat. Jawaban yang benar: " + ((tj != "") ? tj : "pilihan " + "ABCD".charAt(c)) + ".", "sedih", 150);
	}
}

// ---------- pelacak rantai (mengganti catatan teks saja) ----------
function warnaPeran(p) {
	if (p == "Produsen") {
		return 0x4CAF50;
	}
	if (p == "Pengurai") {
		return 0x8D6E63;
	}
	if (p == "Konsumen puncak") {
		return 0xE53935;
	}
	return 0xE8A317;
}

function penjelasanPeran(peran, nama) {
	if (peran == "Produsen") {
		return nama + " adalah produsen: membuat makanan sendiri, awal rantai makanan.";
	}
	if (peran == "Pengurai") {
		return nama + " adalah pengurai: mengubah sisa makhluk mati menjadi zat hara.";
	}
	if (peran == "Konsumen puncak") {
		return nama + " adalah konsumen puncak: ujung rantai makanan.";
	}
	return nama + " adalah " + peran.toLowerCase() + ": makan makhluk lain untuk mendapat energi.";
}

function buatTracker() {
	var d = DATA[levelAktif];
	var rak = new Sprite();
	rak.x = 112;
	rak.y = 645;
	rak.mouseEnabled = false;
	rak.mouseChildren = false;
	layar.addChild(rak);
	trackerChip = [];
	var jarak = Math.min(76, 420 / Math.max(1, d.n.length - 1));
	for (var i = 0; i < d.n.length; i++) {
		var cp = new Sprite();
		cp.x = i * jarak;
		rak.addChild(cp);
		trackerChip.push(cp);
		if (i < d.n.length - 1) {
			var gs = new Sprite();
			gs.graphics.lineStyle(3, 0xFFFFFF, 0.5);
			gs.graphics.moveTo(i * jarak + 22, 0);
			gs.graphics.lineTo((i + 1) * jarak - 22, 0);
			rak.addChildAt(gs, 0);
		}
	}
	trackerPop = -1;
}

function gambarChipTracker(i, ada) {
	var d = DATA[levelAktif];
	var cp = trackerChip[i];
	while (cp.numChildren > 0) {
		cp.removeChildAt(0);
	}
	cp.graphics.clear();
	cp.graphics.lineStyle(3, ada ? 0xFFFFFF : 0x8FA79A);
	cp.graphics.beginFill(ada ? warnaPeran(d.peran[i]) : 0x2B4A36);
	cp.graphics.drawCircle(0, 0, 20);
	cp.graphics.endFill();
	var huruf = ada ? String(d.n[i]).charAt(0) : "?";
	teks(cp, huruf, 22, 0xFFFFFF, -20, -14, 40, true, "center");
}

function perbaruiTracker() {
	if (trackerChip.length == 0) {
		return;
	}
	var p = ambilPetunjuk();
	for (var i = 0; i < trackerChip.length; i++) {
		gambarChipTracker(i, p[i] == true);
		if (i == trackerPop) {
			var cp = trackerChip[i];
			cp.scaleX = 0.2;
			cp.scaleY = 0.2;
			tween(cp, { scaleX: 1, scaleY: 1 }, 26, easeElastis);
			ledakan(112 + cp.x, 645, 10, [0xE8A317, 0xFFFFFF]);
		}
	}
	trackerPop = -1;
}

// komentar maskot setelah kartu petunjuk ditutup
function komentarPetunjuk(i, baru) {
	if (!sesuai("Level") || root.currentFrameLabel != "selidiki") {
		return;
	}
	var d = DATA[levelAktif];
	var n = hitungDitemukan();
	var total = d.n.length;
	var psn = penjelasanPeran(d.peran[i], d.n[i]);
	if (!baru) {
		psn = "Kamu sudah mencatat ini. " + psn;
		maskotBicara(psn, "bicara", 110);
	} else if (n >= total) {
		maskotBicara("Semua petunjuk lengkap, hebat! " + psn + " Sekarang tekan Papan Bukti.", "senang", 150);
		konfeti(40);
		sorotKedip(root.getChildByName("btnPapan"), 120);
	} else if (n == ambangPapan()) {
		maskotBicara(psn + " Papan Bukti sudah terbuka, tapi petunjuk lain masih bisa dicari (" + n + " dari " + total + ").", "senang", 150);
		sorotKedip(root.getChildByName("btnPapan"), 90);
	} else {
		maskotBicara(psn + " (" + n + " dari " + total + " petunjuk)", "bicara", 130);
	}
}

// ---------- peta: panah petunjuk dan transisi masuk level ----------
function petaAnim() {
	var tujuan = -1;
	var siapN = jumlahLevelSiap();
	for (var i = 0; i < 5; i++) {
		var terbuka = (i < siapN) && ((i == 0) || (lagu.data.bintang[i - 1] > 0));
		if (terbuka && lagu.data.bintang[i] == 0) {
			tujuan = i;
			break;
		}
	}
	if (tujuan < 0) {
		return;
	}
	var m = root.getChildByName("lvl" + tujuan);
	if (m == null) {
		return;
	}
	penunjukPeta = new Sprite();
	penunjukPeta.mouseEnabled = false;
	penunjukPeta.graphics.beginFill(0xE8A317);
	penunjukPeta.graphics.lineStyle(3, 0xFFFFFF);
	penunjukPeta.graphics.moveTo(-22, -20);
	penunjukPeta.graphics.lineTo(22, -20);
	penunjukPeta.graphics.lineTo(0, 12);
	penunjukPeta.graphics.lineTo(-22, -20);
	penunjukPeta.graphics.endFill();
	penunjukPeta.x = m.x + 107;
	penunjukY = m.y - 28;
	penunjukPeta.y = penunjukY;
	layar.addChild(penunjukPeta);
}

function masukLevelAnim(i) {
	if (levelMasukKunci) {
		return;
	}
	levelMasukKunci = true;
	var m = root.getChildByName("lvl" + i);
	mainkan("pop");
	if (m == null) {
		root.gotoAndStop(1, "Level" + (i + 1));
		return;
	}
	ledakan(m.x + 107, m.y + 100, 16, [0xE8A317, 0xFFFFFF]);
	var st = ambilState(m);
	daftarAnim(st);
	tween(st, { pop: 1.3 }, 8, easeKeluar, 0, function () { root.gotoAndStop(1, "Level" + (i + 1)); });
}

// ---------- ending dan layar akhir ----------
function buatBintang(r, penuh) {
	var s = new Sprite();
	s.graphics.lineStyle(3, penuh ? 0xFFFFFF : 0x8FA79A);
	s.graphics.beginFill(penuh ? 0xE8A317 : 0x2B4A36);
	s.graphics.moveTo(0, -r);
	for (var i = 1; i < 10; i++) {
		var rr = (i % 2 == 0) ? r : r * 0.45;
		var an = -Math.PI / 2 + i * Math.PI / 5;
		s.graphics.lineTo(Math.cos(an) * rr, Math.sin(an) * rr);
	}
	s.graphics.lineTo(0, -r);
	s.graphics.endFill();
	return s;
}

function animasiBintang(banyak) {
	if (layar == null) {
		return;
	}
	for (var i = 0; i < 3; i++) {
		pasangBintang(i, banyak);
	}
}

function pasangBintang(i, banyak) {
	var penuh = (i < banyak);
	var s = buatBintang(34, penuh);
	s.x = 550 + i * 90;
	s.y = 104;
	s.scaleX = 0;
	s.scaleY = 0;
	layar.addChild(s);
	tween(s, { scaleX: 1, scaleY: 1, rotation: 360 }, 30, easeBalik, 16 + i * 14, function () {
		s.rotation = 0;
		if (penuh) {
			mainkan("pop");
			ledakan(s.x, s.y, 8, [0xE8A317, 0xFFFFFF]);
		}
	});
}

function hitungNaik(tf, total, akhiran) {
	var pr = { v: 0 };
	tween(pr, { v: total }, 40, easeKeluar, 10, null, function () { tf.text = int(Math.round(pr.v)) + akhiran; });
}

// ---------- pembaruan tiap frame: sorotan papan, panah peta, makhluk ular ----------
function setSorotSlot(idx) {
	slotSorotIdx = idx;
	for (var k = 0; k < isi.length; k++) {
		var sl = root.getChildByName("slot" + k);
		if (sl != null) {
			sl.filters = (k == idx) ? [new GlowFilter(0xFFF176, 1, 16, 16, 3, 2)] : [];
		}
	}
}

function perbaruiSorot() {
	if (penunjukPeta != null && penunjukPeta.parent != null) {
		penunjukPeta.y = penunjukY + Math.sin(animTik * 0.16) * 9;
	}
	if (sesuai("Level") && root.currentFrameLabel == "papan" && isi != null && !kunciPapan) {
		if (aktif != null) {
			var terdekat = -1;
			var jmin = 100;
			for (var k = 0; k < isi.length; k++) {
				var sl = root.getChildByName("slot" + k);
				if (sl == null) {
					continue;
				}
				var dx = (aktif.x + 85) - (sl.x + 100);
				var dy = (aktif.y + 28) - (sl.y + 45);
				var jr = Math.sqrt(dx * dx + dy * dy);
				if (jr < jmin && isi[k] == -1) {
					jmin = jr;
					terdekat = k;
				}
			}
			if (terdekat != slotSorotIdx) {
				setSorotSlot(terdekat);
			}
		} else if (slotSorotIdx != -1) {
			setSorotSlot(-1);
		}
	}
	// makhluk yang belum diperiksa bersinar lembut (animasi berulang)
	if (animTik % 3 == 0 && sesuai("Level") && root.currentFrameLabel == "selidiki" && layar != null) {
		var p = ambilPetunjuk();
		for (var i = 0; i < DATA[levelAktif].n.length; i++) {
			var o = root.getChildByName("obj" + i);
			if (o == null || o.visible == false) {
				continue;
			}
			var sedangKedip = false;
			for (var q = 0; q < kedipList.length; q++) {
				if (kedipList[q].o == o) {
					sedangKedip = true;
				}
			}
			if (sedangKedip) {
				continue;
			}
			if (p[i] != true) {
				var kuat = 6 + 8 * (Math.sin(animTik * 0.12 + i) * 0.5 + 0.5);
				o.filters = [new GlowFilter(0xFFF176, 0.9, kuat, kuat, 2, 2)];
			} else if (o.filters.length > 0) {
				o.filters = [];
			}
		}
	}
	// makhluk di Game Rantai berdenyut, dan berkedip merah saat dijadikan petunjuk
	if (sesuai("Ular") && ularMakanan != null) {
		if (ularSorotSisa > 0) {
			ularSorotSisa--;
		}
		for (var u = 0; u < ularMakanan.length; u++) {
			var mk = ularMakanan[u];
			if (mk.siap != true || mk.mc.parent == null) {
				continue;
			}
			var sk = 0.29 + Math.sin(animTik * 0.12 + u) * 0.018;
			mk.mc.scaleX = sk;
			mk.mc.scaleY = sk;
			mk.mc.rotation = Math.sin(animTik * 0.08 + u) * 6;
			if (ularSorotSisa > 0 && mk.idx == ularSorotIdx) {
				var gk = 10 + 14 * (Math.sin(animTik * 0.35) * 0.5 + 0.5);
				mk.mc.filters = [new GlowFilter(0xFF5252, 1, gk, gk, 3, 2)];
			} else {
				mk.mc.filters = [new GlowFilter(0xFFF3B0, 0.9, 10, 10, 2, 2)];
			}
		}
	}
}

// ---------- satu ticker untuk semuanya ----------
function tikAnim(e) {
	animTik++;
	perbaruiTween();
	perbaruiObjek();
	perbaruiPartikel();
	perbaruiKedip();
	perbaruiSorot();
	perbaruiMaskot();
}
root.removeEventListener(Event.ENTER_FRAME, tikAnim);
root.addEventListener(Event.ENTER_FRAME, tikAnim);
maskotMuat();



// ============================================================
// MEDALI (tambahan versi web)
// Medali level, diberikan di layar ending setiap level (yang tertinggi disimpan):
//   Perunggu : ending baik (minimal 3 dari 5 jawaban kuis benar)
//   Perak    : minimal 4 jawaban benar DAN skor papan bukti minimal 80
//   Emas     : 5 jawaban benar, skor papan bukti 100, DAN menang Game Rantai setelah kuis
// Lencana khusus, terlihat di layar Akhir:
//   Mata Elang       : semua petunjuk ditemukan di kelima level
//   Detektif Mandiri : ending baik tanpa memakai bantuan Hoo (hapus 2 jawaban)
//   Penjaga Rantai   : menang Game Rantai di kelima habitat
//   Detektif Legenda : medali Emas di kelima level
// ============================================================
var NAMA_MEDALI = ["Belum ada", "Perunggu", "Perak", "Emas"];
var WARNA_NAMA_MEDALI = [0x9AA59C, 0xB0652A, 0x78909C, 0xC99700];
var SYARAT_MEDALI = ["", "ending baik, minimal 3 jawaban benar",
	"minimal 4 jawaban benar dan skor papan bukti minimal 80",
	"5 jawaban benar, papan bukti 100, dan menang Game Rantai"];
var NAMA_HABITAT = ["Sawah", "Hutan Hujan", "Laut", "Savana", "Kutub"];
var LENCANA = [
	{ k: "mataElang", nama: "Mata Elang", syarat: "Temukan semua petunjuk di kelima level.", warna: 0x1E88E5, ikon: "mata" },
	{ k: "mandiri", nama: "Detektif Mandiri", syarat: "Raih ending baik tanpa memakai bantuan Hoo (hapus 2 jawaban).", warna: 0x8E24AA, ikon: "topi" },
	{ k: "penjaga", nama: "Penjaga Rantai", syarat: "Menangkan Game Rantai di kelima habitat.", warna: 0x2E7D32, ikon: "ular" },
	{ k: "legenda", nama: "Detektif Legenda", syarat: "Raih medali Emas di kelima habitat (Sawah, Hutan, Laut, Savana, Kutub).", warna: 0xD84315, ikon: "mahkota" }
];
var medaliTertunda = false;
var medaliBenar = 0;
var medaliSkor = 0;
var medaliTanpaBantuan = false;

function hitungMedali(benar, skor, menangUlar) {
	if (benar >= 5 && skor >= 100 && menangUlar) {
		return 3;
	}
	if (benar >= 4 && skor >= 80) {
		return 2;
	}
	if (benar >= 3) {
		return 1;
	}
	return 0;
}

function jumlahMedali() {
	var n = 0;
	for (var i = 0; i < 5; i++) {
		if (lagu.data.medali[i] > 0) {
			n++;
		}
	}
	return n;
}

function hitungJenisMedali() {
	var h = [0, 0, 0, 0];
	for (var i = 0; i < 5; i++) {
		h[lagu.data.medali[i]]++;
	}
	return h;
}

function daftarLencanaDiraih() {
	var a = [];
	for (var i = 0; i < LENCANA.length; i++) {
		if (lagu.data.lencana[LENCANA[i].k] == true) {
			a.push(LENCANA[i].nama);
		}
	}
	return a;
}

// periksa lencana khusus; kembalikan daftar lencana yang BARU didapat
function cekLencana(mandiriSekarang) {
	var L = lagu.data.lencana;
	var baru = [];
	function beri(k) {
		if (L[k] != true) {
			L[k] = true;
			for (var j = 0; j < LENCANA.length; j++) {
				if (LENCANA[j].k == k) {
					baru.push(LENCANA[j].nama);
				}
			}
		}
	}
	var semua = true;
	var semuaUlar = true;
	var semuaEmas = true;
	for (var l = 0; l < 5; l++) {
		var p = lagu.data.petunjuk["l" + l];
		if (p == undefined) {
			semua = false;
		} else {
			for (var i = 0; i < DATA[l].n.length; i++) {
				if (p[i] != true) {
					semua = false;
				}
			}
		}
		if (!(lagu.data.ular[l] > 0)) {
			semuaUlar = false;
		}
		if (lagu.data.medali[l] < 3) {
			semuaEmas = false;
		}
	}
	if (semua) {
		beri("mataElang");
	}
	if (mandiriSekarang) {
		beri("mandiri");
	}
	if (semuaUlar) {
		beri("penjaga");
	}
	if (semuaEmas) {
		beri("legenda");
	}
	return baru;
}

// ---------- gambar medali dan lencana (lewat kode, tanpa simbol Library baru) ----------
function pathBintang(g, r, cx, cy) {
	g.moveTo(cx, cy - r);
	for (var i = 1; i < 10; i++) {
		var rr = (i % 2 == 0) ? r : r * 0.45;
		var an = -Math.PI / 2 + i * Math.PI / 5;
		g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr);
	}
	g.lineTo(cx, cy - r);
}

// medali khas tiap habitat: lambang dan warna pita berbeda, logam menunjukkan tingkat
var NAMA_MEDALI_HABITAT = ["Sawah", "Hutan", "Laut", "Savana", "Kutub"];
var PITA_HABITAT = [[0x2E7D32, 0xF9A825], [0x1B5E20, 0x795548], [0x1565C0, 0x4FC3F7], [0xE65100, 0x8D6E63], [0x0288D1, 0xE1F5FE]];

function namaMedali(lv, t) {
	return "Medali " + NAMA_MEDALI_HABITAT[lv] + " " + NAMA_MEDALI[t];
}

function gambarMedali(lv, tingkat, r) {
	var s = new Sprite();
	s.mouseChildren = false;
	var g = s.graphics;
	var tepi = [0x5B6B60, 0x8A4B1C, 0x7E8B93, 0xB8860B][tingkat];
	var muka = [0x2B4A36, 0xCD7F32, 0xCFD8DC, 0xFFC928][tingkat];
	var dalam = [0x37594A, 0xE09A5A, 0xECEFF1, 0xFFE082][tingkat];
	var pita = PITA_HABITAT[lv];
	if (tingkat > 0) {
		g.beginFill(pita[0]);
		g.moveTo(-r * 0.8, -r * 2.05);
		g.lineTo(-r * 0.18, -r * 2.05);
		g.lineTo(r * 0.3, -r * 0.6);
		g.lineTo(-r * 0.32, -r * 0.6);
		g.endFill();
		g.beginFill(pita[0]);
		g.moveTo(r * 0.8, -r * 2.05);
		g.lineTo(r * 0.18, -r * 2.05);
		g.lineTo(-r * 0.3, -r * 0.6);
		g.lineTo(r * 0.32, -r * 0.6);
		g.endFill();
		g.beginFill(pita[1]);
		g.moveTo(-r * 0.62, -r * 2.05);
		g.lineTo(-r * 0.46, -r * 2.05);
		g.lineTo(r * 0.02, -r * 0.62);
		g.lineTo(-r * 0.14, -r * 0.62);
		g.endFill();
		g.beginFill(pita[1]);
		g.moveTo(r * 0.62, -r * 2.05);
		g.lineTo(r * 0.46, -r * 2.05);
		g.lineTo(-r * 0.02, -r * 0.62);
		g.lineTo(r * 0.14, -r * 0.62);
		g.endFill();
	}
	g.beginFill(0x000000, 0.25);
	g.drawCircle(r * 0.06, r * 0.1, r);
	g.endFill();
	g.beginFill(tepi);
	g.drawCircle(0, 0, r);
	g.endFill();
	g.beginFill(muka);
	g.drawCircle(0, 0, r * 0.84);
	g.endFill();
	g.beginFill(dalam);
	g.drawCircle(0, 0, r * 0.64);
	g.endFill();
	// lambang habitat di tengah medali (redup jika belum didapat)
	lambangHabitat(g, lv, r * 0.46, tingkat > 0 ? tepi : 0x5B7A68, dalam, -r * 0.06);
	if (tingkat > 0) {
		// bintang kecil: 1 perunggu, 2 perak, 3 emas
		if (r >= 18) {
			for (var j = 0; j < tingkat; j++) {
				g.beginFill(tepi);
				pathBintang(g, r * 0.11, (j - (tingkat - 1) / 2) * r * 0.25, r * 0.74);
				g.endFill();
			}
		}
		g.beginFill(0xFFFFFF, 0.35);
		g.drawEllipse(-r * 0.62, -r * 0.7, r * 0.6, r * 0.32);
		g.endFill();
	}
	return s;
}

// lambang: padi (sawah), daun (hutan), ikan (laut), pohon akasia (savana), kepingan salju (kutub)
function lambangHabitat(g, lv, sz, c, latar, dy) {
	var i;
	if (lv == 0) {
		g.lineStyle(sz * 0.13, c);
		g.moveTo(-sz * 0.05, sz * 0.95 + dy);
		g.curveTo(-sz * 0.05, -sz * 0.2 + dy, sz * 0.3, -sz * 0.95 + dy);
		g.lineStyle();
		for (i = 0; i < 4; i++) {
			var yy = sz * 0.42 - i * sz * 0.36 + dy;
			var xx = -sz * 0.05 + i * sz * 0.08;
			g.beginFill(c);
			g.drawEllipse(xx - sz * 0.5, yy - sz * 0.12, sz * 0.42, sz * 0.24);
			g.drawEllipse(xx + sz * 0.08, yy - sz * 0.22, sz * 0.42, sz * 0.24);
			g.endFill();
		}
	} else if (lv == 1) {
		g.beginFill(c);
		g.moveTo(0, -sz + dy);
		g.curveTo(sz * 1.05, -sz * 0.25 + dy, 0, sz * 0.85 + dy);
		g.curveTo(-sz * 1.05, -sz * 0.25 + dy, 0, -sz + dy);
		g.endFill();
		g.lineStyle(sz * 0.09, latar);
		g.moveTo(0, -sz * 0.7 + dy);
		g.lineTo(0, sz * 0.75 + dy);
		g.moveTo(0, -sz * 0.15 + dy);
		g.lineTo(sz * 0.38, -sz * 0.45 + dy);
		g.moveTo(0, -sz * 0.15 + dy);
		g.lineTo(-sz * 0.38, -sz * 0.45 + dy);
		g.moveTo(0, sz * 0.3 + dy);
		g.lineTo(sz * 0.4, 0 + dy);
		g.moveTo(0, sz * 0.3 + dy);
		g.lineTo(-sz * 0.4, 0 + dy);
		g.lineStyle();
		g.lineStyle(sz * 0.12, c);
		g.moveTo(0, sz * 0.8 + dy);
		g.lineTo(0, sz * 1.05 + dy);
		g.lineStyle();
	} else if (lv == 2) {
		g.beginFill(c);
		g.drawEllipse(-sz * 0.85, -sz * 0.42 + dy, sz * 1.3, sz * 0.84);
		g.moveTo(sz * 0.32, dy);
		g.lineTo(sz * 0.95, -sz * 0.5 + dy);
		g.lineTo(sz * 0.95, sz * 0.5 + dy);
		g.lineTo(sz * 0.32, dy);
		g.endFill();
		g.beginFill(latar);
		g.drawCircle(-sz * 0.48, -sz * 0.08 + dy, sz * 0.11);
		g.endFill();
		g.lineStyle(sz * 0.1, c);
		g.moveTo(-sz * 0.9, sz * 0.78 + dy);
		g.curveTo(-sz * 0.45, sz * 0.55 + dy, 0, sz * 0.78 + dy);
		g.curveTo(sz * 0.45, sz * 1.0 + dy, sz * 0.9, sz * 0.78 + dy);
		g.lineStyle();
	} else if (lv == 3) {
		g.beginFill(c);
		g.drawRect(-sz * 0.08, -sz * 0.25 + dy, sz * 0.16, sz * 1.15);
		g.drawEllipse(-sz * 0.95, -sz * 0.78 + dy, sz * 1.9, sz * 0.5);
		g.endFill();
		g.lineStyle(sz * 0.11, c);
		g.moveTo(0, sz * 0.1 + dy);
		g.lineTo(-sz * 0.45, -sz * 0.4 + dy);
		g.moveTo(0, -sz * 0.05 + dy);
		g.lineTo(sz * 0.5, -sz * 0.42 + dy);
		g.moveTo(-sz * 0.85, sz * 0.92 + dy);
		g.lineTo(sz * 0.85, sz * 0.92 + dy);
		g.lineStyle();
	} else {
		g.lineStyle(sz * 0.13, c);
		for (i = 0; i < 6; i++) {
			var an = i * Math.PI / 3 - Math.PI / 2;
			var ex = Math.cos(an) * sz, ey = Math.sin(an) * sz + dy;
			g.moveTo(0, dy);
			g.lineTo(ex, ey);
			var mx = Math.cos(an) * sz * 0.6, my = Math.sin(an) * sz * 0.6 + dy;
			g.moveTo(mx, my);
			g.lineTo(mx + Math.cos(an + 0.7) * sz * 0.3, my + Math.sin(an + 0.7) * sz * 0.3);
			g.moveTo(mx, my);
			g.lineTo(mx + Math.cos(an - 0.7) * sz * 0.3, my + Math.sin(an - 0.7) * sz * 0.3);
		}
		g.lineStyle();
	}
}

function gambarLencana(def, dapat, r) {
	var s = new Sprite();
	s.mouseChildren = false;
	var g = s.graphics;
	var w = dapat ? def.warna : 0x37594A;
	// bentuk perisai segi enam
	g.beginFill(0x000000, 0.25);
	segiEnam(g, r, 2, 3);
	g.endFill();
	g.lineStyle(3, dapat ? 0xFFFFFF : 0x6B7F72);
	g.beginFill(w);
	segiEnam(g, r, 0, 0);
	g.endFill();
	g.lineStyle();
	var c = dapat ? 0xFFFFFF : 0x6B7F72;
	if (def.ikon == "mata") {
		g.beginFill(c);
		g.drawEllipse(-r * 0.58, -r * 0.3, r * 1.16, r * 0.6);
		g.endFill();
		g.beginFill(w);
		g.drawCircle(0, 0, r * 0.24);
		g.endFill();
	} else if (def.ikon == "topi") {
		g.beginFill(c);
		g.drawEllipse(-r * 0.62, r * 0.08, r * 1.24, r * 0.26);
		g.drawRoundRect(-r * 0.36, -r * 0.42, r * 0.72, r * 0.56, r * 0.25, r * 0.25);
		g.endFill();
		g.beginFill(w);
		g.drawRect(-r * 0.36, -r * 0.04, r * 0.72, r * 0.1);
		g.endFill();
	} else if (def.ikon == "ular") {
		g.lineStyle(r * 0.2, c);
		g.moveTo(r * 0.4, -r * 0.42);
		g.curveTo(-r * 0.5, -r * 0.5, -r * 0.1, 0);
		g.curveTo(r * 0.45, r * 0.45, -r * 0.42, r * 0.4);
		g.lineStyle();
	} else {
		g.beginFill(c);
		g.moveTo(-r * 0.55, r * 0.34);
		g.lineTo(-r * 0.6, -r * 0.32);
		g.lineTo(-r * 0.27, -r * 0.05);
		g.lineTo(0, -r * 0.48);
		g.lineTo(r * 0.27, -r * 0.05);
		g.lineTo(r * 0.6, -r * 0.32);
		g.lineTo(r * 0.55, r * 0.34);
		g.lineTo(-r * 0.55, r * 0.34);
		g.endFill();
	}
	if (!dapat) {
		s.alpha = 0.75;
	}
	return s;
}

function segiEnam(g, r, dx, dy) {
	for (var i = 0; i <= 6; i++) {
		var an = -Math.PI / 2 + i * Math.PI / 3;
		var px = dx + Math.cos(an) * r;
		var py = dy + Math.sin(an) * r;
		if (i == 0) {
			g.moveTo(px, py);
		} else {
			g.lineTo(px, py);
		}
	}
}

function tandaCentang(induk, x, y, ok) {
	var s = new Sprite();
	s.x = x;
	s.y = y;
	var g = s.graphics;
	g.beginFill(ok ? 0x43A047 : 0xBDBDBD);
	g.drawCircle(0, 0, 11);
	g.endFill();
	g.lineStyle(3, 0xFFFFFF);
	if (ok) {
		g.moveTo(-5, 0);
		g.lineTo(-1, 4);
		g.lineTo(6, -4);
	} else {
		g.moveTo(-4, -4);
		g.lineTo(4, 4);
		g.moveTo(4, -4);
		g.lineTo(-4, 4);
	}
	induk.addChild(s);
	return s;
}

function teksInfoMedali(lv) {
	var t = lagu.data.medali[lv];
	var awal = "Level " + (lv + 1) + " · " + NAMA_HABITAT[lv] + ": ";
	if (t == 0) {
		return awal + "belum ada medali. " + namaMedali(lv, 1) + " didapat jika " + SYARAT_MEDALI[1] + ".";
	}
	if (t == 3) {
		return awal + namaMedali(lv, 3) + "! Ini medali tertinggi. Hebat, Detektif!";
	}
	return awal + namaMedali(lv, t) + ". Untuk " + namaMedali(lv, t + 1) + ": " + SYARAT_MEDALI[t + 1] + ".";
}

// ---------- dipanggil di layar ending: hitung, simpan, lalu tampilkan hadiah ----------
function berikanMedaliLevel() {
	var lv = levelAktif;
	if (!medaliTertunda) {
		pasangMedaliEnding(lv);
		return;
	}
	medaliTertunda = false;
	var dapat = hitungMedali(medaliBenar, medaliSkor, ularMenang);
	var lama = lagu.data.medali[lv];
	var naik = dapat > lama;
	if (naik) {
		lagu.data.medali[lv] = dapat;
	}
	var baru = cekLencana(hasilBenar && medaliTanpaBantuan);
	lagu.flush();
	if (lagu.data.identitas != undefined) {
		var dm = dasar("medali");
		dm.level = lv + 1;
		dm.medali = dapat > 0 ? namaMedali(lv, dapat) : "Belum ada";
		dm.rekor = lagu.data.medali[lv] > 0 ? namaMedali(lv, lagu.data.medali[lv]) : "Belum ada";
		dm.benar = medaliBenar;
		dm.skor_papan = medaliSkor;
		dm.menang_ular = ularMenang ? "ya" : "tidak";
		dm.lencana_baru = baru.join(", ");
		kirimData(dm);
	}
	// tunggu bintang selesai muncul, lalu buka jendela hadiah
	tween({ v: 0 }, { v: 1 }, 1, null, 62, function () {
		if (sesuai("Level") && root.currentFrameLabel != null && root.currentFrameLabel.indexOf("ending") == 0) {
			bukaHadiah(lv, dapat, naik, lama, baru);
		}
	});
}

function bukaHadiah(lv, dapat, naik, lama, baru) {
	maskotTutupBubble();
	var modal = new Sprite();
	modal.graphics.beginFill(0x000000, 0.6);
	modal.graphics.drawRect(0, 0, 1280, 720);
	modal.graphics.endFill();
	modal.alpha = 0;
	layar.addChild(modal);
	tween(modal, { alpha: 1 }, 8, easeKeluar);

	var kartu = new Sprite();
	kartu.x = 640;
	kartu.y = 352;
	modal.addChild(kartu);
	kartu.scaleX = 0.6;
	kartu.scaleY = 0.6;
	tween(kartu, { scaleX: 1, scaleY: 1 }, 16, easeBalik);

	teks(kartu, "Hadiah Level " + (lv + 1) + " · " + NAMA_HABITAT[lv], 28, 0x2E7D32, -340, -220, 680, true, "center");
	var medal = gambarMedali(lv, dapat, 48);
	medal.x = 0;
	medal.y = -380;
	kartu.addChild(medal);
	var putar = { v: 0 };
	tween(medal, { y: -66 }, 28, easeMantul, 6);
	tween(putar, { v: 1 }, 40, easeKeluar, 6, null, function () { medal.scaleX = Math.cos(putar.v * Math.PI * 4); });
	tween({ v: 0 }, { v: 1 }, 1, null, 30, function () {
		if (dapat > 0) {
			mainkan(naik ? "menang" : "selesai");
			ledakan(640, kartu.y - 66, 24, [0xE8A317, 0xFFF3B0, 0xFFFFFF]);
			if (naik) {
				konfeti(60);
			}
			maskotReaksi("senang");
		} else {
			mainkan("salah");
			maskotReaksi("sedih");
		}
	});

	var judul = (dapat > 0) ? namaMedali(lv, dapat) + "!" : "Belum dapat " + "Medali " + NAMA_MEDALI_HABITAT[lv];
	teks(kartu, judul, 36, WARNA_NAMA_MEDALI[dapat], -340, -12, 680, true, "center");
	var status;
	if (dapat == 0) {
		status = "Ayo coba lagi! Raih minimal 3 jawaban benar.";
	} else if (naik && lama > 0) {
		status = "Naik dari " + NAMA_MEDALI[lama] + ". Medali baru tersimpan!";
	} else if (naik) {
		status = "Medali pertamamu di habitat " + NAMA_HABITAT[lv] + "!";
	} else {
		status = "Rekor medalimu di habitat ini tetap " + NAMA_MEDALI[lama] + ".";
	}
	// setiap baris ditaruh di bawah baris sebelumnya sesuai tingginya, jadi teks tidak saling menimpa
	var tfStatus = teks(kartu, status, 20, 0x5D4037, -320, 34, 640, true, "center");
	var yy = tfStatus.y + tfStatus.height + 6;

	// daftar syarat, dicentang sesuai hasil putaran ini
	for (var t = 1; t <= 3; t++) {
		var tfS = teks(kartu, NAMA_MEDALI[t] + ": " + SYARAT_MEDALI[t], 18, dapat >= t ? 0x1E2B22 : 0x8D8D8D, -246, yy, 580, dapat >= t);
		tandaCentang(kartu, -292, yy + 12, dapat >= t);
		var mini = gambarMedali(lv, t, 9);
		mini.x = -262;
		mini.y = yy + 13;
		kartu.addChild(mini);
		yy += Math.max(30, tfS.height + 4);
	}
	var hasil = "Hasilmu: " + medaliBenar + " jawaban benar \u00B7 papan bukti " + medaliSkor + " \u00B7 Game Rantai " + (ularMenang ? "menang" : "kalah");
	var tfH = teks(kartu, hasil, 18, 0x2E7D32, -340, yy + 6, 680, true, "center");
	yy = tfH.y + tfH.height;
	if (baru.length > 0) {
		var tfL = teks(kartu, "Lencana baru: " + baru.join(", ") + "!", 20, 0x8E24AA, -340, yy, 680, true, "center");
		tfL.alpha = 0;
		tween(tfL, { alpha: 1 }, 12, easeKeluar, 40);
		yy = tfL.y + tfL.height;
	}
	// kartu digambar setelah isinya tersusun, tingginya mengikuti isi
	var yTombol = yy + 34;
	var bawah = yTombol + 40;
	var g = kartu.graphics;
	g.beginFill(0x000000, 0.3);
	g.drawRoundRect(-336, -226, 680, bawah + 234, 38, 38);
	g.endFill();
	g.lineStyle(5, 0xE8A317);
	g.beginFill(0xFFF8E1);
	g.drawRoundRect(-340, -232, 680, bawah + 232, 38, 38);
	g.endFill();
	// kartu tetap di tengah layar walau tingginya berubah
	kartu.y = 360 - (bawah - 232) / 2;

	var tombol = new Sprite();
	tombol.x = 0;
	tombol.y = yTombol;
	tombol.buttonMode = true;
	tombol.mouseChildren = false;
	var tg = tombol.graphics;
	tg.beginFill(0x9A6200);
	tg.drawRoundRect(-90, -18, 180, 46, 40, 40);
	tg.endFill();
	tg.beginFill(0xF2B22A);
	tg.drawRoundRect(-90, -22, 180, 44, 40, 40);
	tg.endFill();
	teks(tombol, "Oke", 24, 0x1E2B22, -90, -17, 180, true, "center");
	kartu.addChild(tombol);
	animHover(tombol, 1.08);
	tombol.addEventListener(MouseEvent.CLICK, function (e) {
		mainkan("klik");
		tombol.mouseEnabled = false;
		tween(modal, { alpha: 0 }, 8, easeKeluar, 0, function () {
			if (modal.parent != null) {
				modal.parent.removeChild(modal);
			}
			pasangMedaliEnding(lv);
			if (dapat == 3) {
				maskotBicara(namaMedali(lv, 3) + "! Kamu benar-benar detektif ahli.", "senang", 90);
			} else if (dapat > 0) {
				maskotBicara("Selamat! Untuk " + namaMedali(lv, dapat + 1) + ": " + SYARAT_MEDALI[dapat + 1] + ".", "senang", 140);
			} else {
				maskotBicara("Tekan Ulang untuk mencoba lagi. Kamu pasti bisa dapat medali!", "bicara", 110);
			}
		});
	});
}

// medali terbaik level ini tetap terlihat di pojok kartu ending
function pasangMedaliEnding(lv) {
	if (!sesuai("Level") || layar == null) {
		return;
	}
	var t = lagu.data.medali[lv];
	var md = gambarMedali(lv, t, 30);
	md.x = 985;
	md.y = 215;
	md.buttonMode = true;
	md.scaleX = 0;
	md.scaleY = 0;
	layar.addChild(md);
	tween(md, { scaleX: 1, scaleY: 1 }, 20, easeElastis);
	md.addEventListener(MouseEvent.CLICK, function (e) {
		mainkan("klik");
		maskotBicara(teksInfoMedali(lv));
	});
}

// ---------- layar Akhir: koleksi medali dan lencana ----------
function bangunKoleksiMedali() {
	var panel = new Sprite();
	var g = panel.graphics;
	g.lineStyle(3, 0xE8A317, 0.85);
	g.beginFill(0x0E2A17, 0.6);
	g.drawRoundRect(150, 272, 980, 334, 30, 30);
	g.endFill();
	layar.addChild(panel);
	panel.alpha = 0;
	tween(panel, { alpha: 1 }, 14, easeKeluar, 6);
	teks(layar, "Koleksi Medali (" + jumlahMedali() + " dari 5)", 28, 0xE8A317, 0, 280, 1280, true, "center");
	for (var i = 0; i < 5; i++) {
		pasangSlotMedali(i);
	}
	teks(layar, "Lencana khusus (" + daftarLencanaDiraih().length + " dari " + LENCANA.length + ")", 20, 0xFFF3B0, 0, 482, 1280, true, "center");
	for (var j = 0; j < LENCANA.length; j++) {
		pasangSlotLencana(j);
	}
}

function pasangSlotMedali(i) {
	var t = lagu.data.medali[i];
	var cx = 640 + (i - 2) * 190;
	var md = gambarMedali(i, t, 34);
	md.x = cx;
	md.y = 392;
	md.buttonMode = true;
	md.scaleX = 0;
	md.scaleY = 0;
	layar.addChild(md);
	tween(md, { scaleX: 1, scaleY: 1 }, 22, easeBalik, 14 + i * 6, function () {
		md.scaleX = 1;
		md.scaleY = 1;
		animHover(md, 1.12);   // dipasang setelah muncul, supaya ukuran acuannya 1 (bukan 0)
		if (t > 0) {
			ledakan(cx, 392, 6, [0xE8A317, 0xFFFFFF]);
		}
	});
	md.addEventListener(MouseEvent.CLICK, function (e) {
		mainkan("klik");
		maskotBicara(teksInfoMedali(i), t > 0 ? "senang" : "bicara");
	});
	teks(layar, "Medali " + NAMA_MEDALI_HABITAT[i], 18, 0xFFFFFF, cx - 90, 432, 180, true, "center");
	teks(layar, NAMA_MEDALI[t], 17, [0x9AA59C, 0xE09A5A, 0xCFD8DC, 0xFFD54F][t], cx - 90, 454, 180, true, "center");
}

function pasangSlotLencana(j) {
	var def = LENCANA[j];
	var dapat = (lagu.data.lencana[def.k] == true);
	var cx = 640 + (j - 1.5) * 230;
	var lc = gambarLencana(def, dapat, 24);
	lc.x = cx;
	lc.y = 538;
	lc.buttonMode = true;
	lc.scaleX = 0;
	lc.scaleY = 0;
	layar.addChild(lc);
	tween(lc, { scaleX: 1, scaleY: 1 }, 20, easeBalik, 46 + j * 6, function () {
		lc.scaleX = 1;
		lc.scaleY = 1;
		animHover(lc, 1.15);
	});
	lc.addEventListener(MouseEvent.CLICK, function (e) {
		mainkan("klik");
		maskotBicara("Lencana " + def.nama + ": " + def.syarat + (dapat ? " Sudah kamu dapatkan!" : " Belum didapat."), dapat ? "senang" : "bicara");
	});
	teks(layar, def.nama, 15, dapat ? 0xFFFFFF : 0x9AB0A0, cx - 105, 566, 210, true, "center");
}

// ---------- skrip tiap frame (sama seperti layer "Aksi" di Animate) ----------
root.aksi = {
	"Menu": [function () { maskotMuat(); bangunMenu(); }],
	"Petunjuk": [bangunPetunjuk],
	"Identitas": [bangunIdentitas],
	"Peta": [bangunPeta],
	"Akhir": [bangunAkhir],
	"Ular": [bangunUlarPilih, bangunUlarMain, bangunUlarMain, bangunUlarMain, bangunUlarMain, bangunUlarMain, bangunUlarHasil]
};
[0, 1, 2, 3, 4].forEach(function (n) {
	root.aksi["Level" + (n + 1)] = [function () { levelAktif = n; bangunSelidiki(); }, bangunPapan,
		function () { bangunSoal(0); }, function () { bangunSoal(1); }, function () { bangunSoal(2); }, function () { bangunSoal(3); }, function () { bangunSoal(4); },
		bangunEnding, bangunEnding];
});
}
