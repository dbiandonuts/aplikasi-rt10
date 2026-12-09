// Fungsi escape string untuk atribut HTML dan JS
function esc(s) {
  return String(s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

var dataSuratRaw = [];
var suratSedangDiedit = null; // Menyimpan No_Surat jika sedang mode edit
var listWargaForSurat = [];
var _daftarJenisSuratList = [
  'Surat Keterangan Domisili',
  'Surat Pengantar RT',
  'Surat Keterangan Usaha',
  'Surat Keterangan Kelahiran',
  'Surat Keterangan Kematian',
  'Surat Keterangan Tidak Mampu',
  'Surat Izin Keramaian',
  'Surat Keterangan Bersih Diri',
  'Surat Keterangan Pindah',
  'Surat Keterangan Lainnya'
];

var DEFAULT_KETERANGAN_LAIN = 'Warga tersebut di atas benar-benar warga RT. 10/RW. 06 Perumnas Kalinegoro Desa Kalinegoro Kecamatan Mertoyudan Kabupaten Magelang.';

function getRomawiBulan(blnIndex) {
  var romawi = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
  return romawi[blnIndex] || 'I';
}

function getDefaultNomorSurat() {
  var d = new Date();
  var rt = (typeof appConfig !== 'undefined' && appConfig && appConfig.nama_rt) ? appConfig.nama_rt.toUpperCase().replace(/\s+/g, '') : 'RT.10';
  if (rt.indexOf('.') === -1 && rt.match(/^RT\d+/)) {
    rt = rt.replace(/^RT/, 'RT.');
  }
  var romawi = getRomawiBulan(d.getMonth());
  var thn = d.getFullYear();
  return '000/' + rt + '/' + romawi + '/' + thn;
}

function isUserAuthorizedForJenisSurat() {
  if (window.isKetuaOrSuperAdmin && window.isKetuaOrSuperAdmin()) return true;
  if (typeof currentUser !== 'undefined' && currentUser) {
    var r = (currentUser.role || '').toLowerCase();
    var j = (currentUser.jabatan || '').toLowerCase();
    if (r === 'superadmin' || r === 'super_admin' || r === 'admin') return true;
    if (j.includes('ketua') || j.includes('sekretaris') || j.includes('pengurus')) return true;
  }
  return false;
}

function loadDaftarJenisSurat() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    updateJenisSuratDropdowns();
    return;
  }
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success && Array.isArray(r.data) && r.data.length > 0) {
          _daftarJenisSuratList = r.data;
          updateJenisSuratDropdowns();
        }
      } catch(e) {}
    })
    .getDaftarJenisSurat();
}

function updateJenisSuratDropdowns() {
  var filterSel = document.getElementById('filter-surat-jenis');
  if (filterSel) {
    var cur = filterSel.value;
    filterSel.innerHTML = '<option value="">Semua Jenis Surat</option>' +
      _daftarJenisSuratList.map(function(s) {
        return '<option value="' + esc(s) + '"' + (s === cur ? ' selected' : '') + '>' + esc(s) + '</option>';
      }).join('');
  }

  var formSel = document.getElementById('form-surat-jenis');
  if (formSel) {
    var curF = formSel.value || _daftarJenisSuratList[0];
    formSel.innerHTML = _daftarJenisSuratList.map(function(s) {
      return '<option value="' + esc(s) + '"' + (s === curF ? ' selected' : '') + '>' + esc(s) + '</option>';
    }).join('');
  }
}

function openModalKelolaJenisSurat() {
  if (!isUserAuthorizedForJenisSurat()) {
    return showToast('Akses ditolak: Hanya Ketua RT dan Super Admin yang berhak mengelola jenis surat', 'error');
  }

  safeVal('inp-tambah-jenis-surat', '');
  if (_daftarJenisSuratList.length === 0) {
    loadDaftarJenisSurat();
  }
  renderDaftarJenisSuratListUI();
  openModal('modal-kelola-jenis-surat');
  setTimeout(function() {
    var inp = document.getElementById('inp-tambah-jenis-surat');
    if (inp) inp.focus();
  }, 100);
}

function renderDaftarJenisSuratListUI() {
  var container = document.getElementById('list-kelola-jenis-surat-container');
  if (!container) return;
  if (!_daftarJenisSuratList || _daftarJenisSuratList.length === 0) {
    container.innerHTML = '<div class="p-4 text-center text-gray-400 text-xs">Belum ada jenis surat</div>';
    return;
  }
  var html = '';
  _daftarJenisSuratList.forEach(function(item, idx) {
    html += '<div class="p-3 flex items-center justify-between hover:bg-gray-50 transition gap-2">' +
      '<div class="flex items-center gap-2.5">' +
      '  <span class="w-6 h-6 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs">' + (idx + 1) + '</span>' +
      '  <span class="font-semibold text-gray-800 text-xs">' + esc(item) + '</span>' +
      '</div>' +
      '<div class="flex items-center gap-1.5">' +
      '  <button type="button" onclick="editJenisSuratItem(' + idx + ')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Edit Jenis Surat"><i class="fa fa-edit"></i> Edit</button>' +
      '  <button type="button" onclick="hapusJenisSuratItem(' + idx + ')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Hapus Jenis Surat"><i class="fa fa-trash"></i> Hapus</button>' +
      '</div>' +
      '</div>';
  });
  container.innerHTML = html;
}

function tambahJenisSuratBaru() {
  var inp = document.getElementById('inp-tambah-jenis-surat');
  var val = inp ? inp.value.trim() : '';
  if (!val) return showToast('Ketik nama jenis surat terlebih dahulu', 'warning');
  if (_daftarJenisSuratList.some(function(item) { return item.toLowerCase() === val.toLowerCase(); })) {
    return showToast('Jenis surat "' + val + '" sudah ada di daftar', 'warning');
  }
  _daftarJenisSuratList.push(val);
  inp.value = '';
  renderDaftarJenisSuratListUI();
  updateJenisSuratDropdowns();
  saveDaftarJenisSuratKeServer();
}

function editJenisSuratItem(idx) {
  var currentVal = _daftarJenisSuratList[idx];
  var baru = prompt('Ubah nama jenis surat:', currentVal);
  if (baru === null) return;
  baru = baru.trim();
  if (!baru) return showToast('Nama jenis surat tidak boleh kosong', 'warning');
  if (baru !== currentVal) {
    _daftarJenisSuratList[idx] = baru;
    renderDaftarJenisSuratListUI();
    updateJenisSuratDropdowns();
    saveDaftarJenisSuratKeServer();
  }
}

function hapusJenisSuratItem(idx) {
  var nama = _daftarJenisSuratList[idx];
  if (!confirm('Hapus jenis surat "' + nama + '" dari pilihan surat?')) return;
  _daftarJenisSuratList.splice(idx, 1);
  renderDaftarJenisSuratListUI();
  updateJenisSuratDropdowns();
  saveDaftarJenisSuratKeServer();
}

function resetJenisSuratKeDefault() {
  if (!confirm('Kembalikan daftar jenis surat ke preset standar?')) return;
  _daftarJenisSuratList = [
    'Surat Keterangan Domisili',
    'Surat Pengantar RT',
    'Surat Keterangan Usaha',
    'Surat Keterangan Kelahiran',
    'Surat Keterangan Kematian',
    'Surat Keterangan Tidak Mampu',
    'Surat Izin Keramaian',
    'Surat Keterangan Bersih Diri',
    'Surat Keterangan Pindah',
    'Surat Keterangan Lainnya'
  ];
  renderDaftarJenisSuratListUI();
  updateJenisSuratDropdowns();
  saveDaftarJenisSuratKeServer();
}

function saveDaftarJenisSuratKeServer() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) return;
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) showToast(r.message || 'Jenis surat berhasil diperbarui', 'success');
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      showToast('Gagal menyimpan: ' + err.message, 'error');
    })
    .simpanDaftarJenisSurat(_daftarJenisSuratList);
}

function initSuratPage() {
  try {
    var canManage = isUserAuthorizedForJenisSurat();
    if (!canManage) {
      safeHide('btn-kelola-jenis-surat');
      safeHide('btn-kelola-jenis-surat-modal');
    } else {
      safeShow('btn-kelola-jenis-surat');
      safeShow('btn-kelola-jenis-surat-modal');
    }

    var isIssuer = (typeof isAuthorizedSuratIssuer === 'function') ? isAuthorizedSuratIssuer() : false;
    var inpNoManual = document.getElementById('form-surat-nomor-manual');
    var btnCetak = document.getElementById('btn-cetak-surat');
    if (isIssuer) {
      safeText('label-toolbar-buat-surat', 'Terbitkan Surat Baru');
      safeText('label-subtab-buat-surat', 'Formulir Penerbitan Surat');
      if (inpNoManual) { inpNoManual.disabled = false; inpNoManual.classList.remove('hidden'); }
      safeHide('info-nomor-surat-warga');
      if (btnCetak) btnCetak.innerHTML = '<i class="fa fa-print"></i> Terbitkan & Cetak Surat';
    } else {
      safeText('label-toolbar-buat-surat', 'Ajukan Permohonan Surat');
      safeText('label-subtab-buat-surat', 'Ajukan Permohonan Surat');
      if (inpNoManual) { inpNoManual.disabled = true; inpNoManual.classList.add('hidden'); }
      safeShow('info-nomor-surat-warga');
      if (btnCetak) btnCetak.innerHTML = '<i class="fa fa-paper-plane"></i> Kirim Pengajuan Surat';
      if (typeof currentUser !== 'undefined' && currentUser) {
        if (currentUser.nama && !safeVal('form-surat-nama')) safeVal('form-surat-nama', currentUser.nama);
        if (currentUser.nik && !safeVal('form-surat-nik')) safeVal('form-surat-nik', currentUser.nik);
      }
    }
  } catch(e) {}

  var today = new Date();
  var dd = String(today.getDate()).padStart(2, '0');
  var mm = String(today.getMonth() + 1).padStart(2, '0');
  var yyyy = today.getFullYear();
  var todayFormatted = dd + '/' + mm + '/' + yyyy;

  safeVal('form-surat-berlaku-mulai', todayFormatted);
  safeVal('form-surat-berlaku-sampai', 'Selesai Keperluan');
  safeVal('form-surat-kewarganegaraan', 'Indonesia');
  safeVal('form-surat-agama', 'Islam');
  safeVal('form-surat-jk', 'L');
  safeVal('form-surat-nomor-manual', getDefaultNomorSurat());
  safeVal('form-surat-keterangan', DEFAULT_KETERANGAN_LAIN);
  safeVal('form-surat-nama-ketua-rw', '');
  safeVal('form-surat-tgl-ttd', (typeof formatTglIndo === 'function') ? formatTglIndo(today) : todayFormatted);
  safeVal('form-surat-petugas', (typeof currentUser !== 'undefined' && currentUser) ? currentUser.nama : '');

  // Set default filter bulan dan tahun berjalan untuk Log Surat
  var selBln = document.getElementById('filter-surat-bulan');
  if (selBln && !selBln.value) {
    selBln.value = String(today.getMonth() + 1);
  }

  loadDaftarJenisSurat();
  loadLogSurat();
  loadWargaForSurat();
  setupKopSuratFromConfig();
  updateTemplateSuratPreview();
}

function setupKopSuratFromConfig() {
  var kota = (typeof appConfig !== 'undefined' && appConfig && appConfig.nama_kota) ? appConfig.nama_kota.toUpperCase() : 'KABUPATEN MAGELANG';
  var kec = (typeof appConfig !== 'undefined' && appConfig && appConfig.nama_kecamatan) ? appConfig.nama_kecamatan.toUpperCase() : 'KECAMATAN MERTOYUDAN';
  var kel = (typeof appConfig !== 'undefined' && appConfig && appConfig.nama_kelurahan) ? appConfig.nama_kelurahan.toUpperCase() : 'DESA KALINEGORO';
  var rw = (typeof appConfig !== 'undefined' && appConfig && appConfig.nama_rw) ? appConfig.nama_rw.toUpperCase() : 'RW.06';
  var rt = (typeof appConfig !== 'undefined' && appConfig && appConfig.nama_rt) ? appConfig.nama_rt.toUpperCase() : 'RT 10';

  // Kop Surat 2 Baris Sesuai Format Blangko
  safeText('kop-instansi-1', kota + ' ' + kec);
  safeText('kop-instansi-2', kel + ' RUKUN WARGA ' + rw.replace(/\D/g, '') + ' (' + rw + ')');

  // Pengesahan
  safeText('preview-rw-jabatan', 'Ketua ' + ((typeof appConfig !== 'undefined' && appConfig && appConfig.nama_rw) ? appConfig.nama_rw : 'RW.06') + ' ' + ((typeof appConfig !== 'undefined' && appConfig && appConfig.nama_kelurahan) ? appConfig.nama_kelurahan : 'Desa Kalinegoro'));
  safeText('preview-rt-jabatan', 'KETUA ' + rt);
  
  var tglIndo = (typeof formatTglIndo === 'function') ? formatTglIndo(new Date()) : todayString();
  safeText('preview-kota-tgl', tglIndo);

  if (typeof appConfig !== 'undefined' && appConfig && appConfig.nama_ketua_rt) {
    safeVal('form-surat-nama-ketua', appConfig.nama_ketua_rt);
    safeText('preview-nama-ketua', appConfig.nama_ketua_rt);
  } else if (typeof currentUser !== 'undefined' && currentUser && currentUser.nama) {
    safeVal('form-surat-nama-ketua', currentUser.nama);
    safeText('preview-nama-ketua', currentUser.nama);
  }
}

function loadWargaForSurat() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) return;
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          listWargaForSurat = r.data || [];
          var sel = document.getElementById('form-surat-warga');
          if (sel) {
            sel.innerHTML = '<option value="">-- Pilih Warga RT --</option>' +
              listWargaForSurat.map(function(w) {
                var nama = w.Nama_Kepala || w.Nama || '';
                var kk = w.ID_KK || w.id || '';
                var rawNik = w.NIK_Kepala || w.NIK || '';
                var canViewOpt = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(kk, w.No_KK, rawNik) : true;
                var optNik = (typeof maskIdentity === 'function') ? maskIdentity(rawNik, canViewOpt) : rawNik;
                var tglLahir = w.Tanggal_Lahir ? (typeof formatTgl === 'function' ? formatTgl(w.Tanggal_Lahir) : String(w.Tanggal_Lahir)) : '';
                return '<option value="' + kk + '" data-nama="' + esc(nama) + '" data-nik="' + esc(optNik) + '" data-alamat="' + esc(w.Alamat || '') + '" data-pekerjaan="' + esc(w.Pekerjaan || '') + '" data-tempat-lahir="' + esc(w.Tempat_Lahir || '') + '" data-tgl-lahir="' + esc(tglLahir) + '" data-jk="' + (w.Jenis_Kelamin || 'L') + '">' +
                       nama + ' (' + (w.No_Rumah ? ('No. ' + w.No_Rumah + ' - ') : '') + kk + ')</option>';
              }).join('');
          }
        }
      } catch(e){}
    })
    .getWargaList();
}

function autoFillSuratFromWarga() {
  var sel = document.getElementById('form-surat-warga');
  if (!sel || sel.selectedIndex <= 0) return;
  var opt = sel.options[sel.selectedIndex];
  safeVal('form-surat-nama', opt.getAttribute('data-nama') || '');
  safeVal('form-surat-nik', opt.getAttribute('data-nik') || '');
  safeVal('form-surat-alamat', opt.getAttribute('data-alamat') || '');
  safeVal('form-surat-pekerjaan', opt.getAttribute('data-pekerjaan') || '');
  safeVal('form-surat-tempat-lahir', opt.getAttribute('data-tempat-lahir') || '');
  safeVal('form-surat-tgl-lahir', opt.getAttribute('data-tgl-lahir') || '');
  
  var jk = opt.getAttribute('data-jk') || '';
  if (jk) {
    if (jk.toUpperCase().startsWith('P') || jk.toLowerCase() === 'perempuan') {
      safeVal('form-surat-jk', 'P');
    } else {
      safeVal('form-surat-jk', 'L');
    }
  }
  updateTemplateSuratPreview();
}

function updateTemplateSuratPreview() {
  var jenis = safeVal('form-surat-jenis') || 'Surat Keterangan';
  var manualNo = safeVal('form-surat-nomor-manual').trim() || getDefaultNomorSurat();
  var nama = safeVal('form-surat-nama').trim();
  var jk = safeVal('form-surat-jk') || 'L';
  var tempatLahir = safeVal('form-surat-tempat-lahir').trim();
  var tglLahir = safeVal('form-surat-tgl-lahir').trim();
  var kewarganegaraan = safeVal('form-surat-kewarganegaraan').trim() || 'Indonesia';
  var agama = safeVal('form-surat-agama').trim() || 'Islam';
  var pekerjaan = safeVal('form-surat-pekerjaan').trim();
  var alamat = safeVal('form-surat-alamat').trim();
  var nik = safeVal('form-surat-nik').trim();
  var keperluan = safeVal('form-surat-keperluan').trim();
  var berlakuMulai = safeVal('form-surat-berlaku-mulai').trim();
  var berlakuSampai = safeVal('form-surat-berlaku-sampai').trim();
  var keterangan = safeVal('form-surat-keterangan').trim() || DEFAULT_KETERANGAN_LAIN;
  var namaKetuaRW = safeVal('form-surat-nama-ketua-rw').trim();
  var namaKetua = safeVal('form-surat-nama-ketua').trim();
  var tglTtd = safeVal('form-surat-tgl-ttd').trim();

  // Judul surat: SURAT KETERANGAN (atau sesuai jenis jika memilih selain standar)
  var judul = 'SURAT KETERANGAN';
  if (jenis && jenis !== 'Surat Keterangan' && jenis !== 'Lainnya') {
    var jUpper = jenis.toUpperCase();
    judul = jUpper.startsWith('SURAT') ? jUpper : ('SURAT KETERANGAN ' + jUpper);
  }
  safeText('surat-judul-dokumen', judul);

  // Nomor surat
  safeText('surat-nomor-dokumen', manualNo);

  // 1. Nama & L / P
  safeText('preview-surat-nama', nama ? nama.toUpperCase() : '................................................................');
  safeText('preview-surat-jk', jk ? (jk === 'L' ? 'L' : 'P') : 'L / P');

  // 2. Tempat tanggal lahir
  var ttl = '';
  if (tempatLahir && tglLahir) ttl = tempatLahir + ', ' + tglLahir;
  else if (tempatLahir) ttl = tempatLahir;
  else if (tglLahir) ttl = tglLahir;
  safeText('preview-surat-ttl', ttl || '................................................................');

  // 3. Kewarganegaraan/Agama
  safeText('preview-surat-kewarganegaraan-agama', (kewarganegaraan || 'Indonesia') + ' / ' + (agama || 'Islam'));

  // 4. Pekerjaan
  safeText('preview-surat-pekerjaan', pekerjaan || '................................................................');

  // 5. Alamat tempat tinggal
  safeText('preview-surat-alamat', alamat || '................................................................');

  // 6. Surat Bukti Diri: KTP No.
  var kkVal = safeVal('form-surat-warga');
  var canViewSuratNIK = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(kkVal, '', nik) : true;
  var displaySuratNIK = (typeof maskIdentity === 'function') ? maskIdentity(nik, canViewSuratNIK) : (nik || '................................................');
  safeText('preview-surat-nik', displaySuratNIK || '................................................');

  // 7. Keperluan
  safeText('preview-surat-keperluan', keperluan || '................................................................');

  // 8. Berlaku Mulai
  safeText('preview-surat-berlaku-mulai', berlakuMulai || '...........................');
  safeText('preview-surat-berlaku-sampai', berlakuSampai || '...........................');

  // 9. Keterangan lain-lain
  safeText('preview-surat-keterangan', keterangan);

  // TTD Kiri: Ketua RW (opsional)
  var elRw = document.getElementById('preview-rw-nama');
  if (namaKetuaRW) {
    safeText('preview-rw-nama', '( ' + namaKetuaRW + ' )');
    if (elRw) elRw.style.textDecoration = 'underline';
  } else {
    safeText('preview-rw-nama', '( ........................................ )');
    if (elRw) elRw.style.textDecoration = 'none';
  }

  // TTD Kanan: Nama Ketua RT
  var elKetua = document.getElementById('preview-nama-ketua');
  if (namaKetua) {
    safeText('preview-nama-ketua', namaKetua);
    if (elKetua) elKetua.style.textDecoration = 'underline';
  } else {
    safeText('preview-nama-ketua', '........................................');
    if (elKetua) elKetua.style.textDecoration = 'none';
  }

  safeText('preview-kota-tgl', tglTtd || '....................................');
}

function cetakBlangkoKosong() {
  // Set tampilan pratinjau menjadi format blangko kosong bertitik-titik persis fisik asli
  safeText('surat-nomor-dokumen', '........ / RT ... / ...... / 20 ...');
  safeText('preview-surat-nama', '................................................................');
  safeText('preview-surat-jk', 'L / P');
  safeText('preview-surat-ttl', '................................................................');
  safeText('preview-surat-kewarganegaraan-agama', '................................................................');
  safeText('preview-surat-pekerjaan', '................................................................');
  safeText('preview-surat-alamat', '................................................................');
  safeText('preview-surat-nik', '................................................');
  safeText('preview-surat-keperluan', '................................................................');
  safeText('preview-surat-berlaku-mulai', '...........................');
  safeText('preview-surat-berlaku-sampai', '...........................');
  safeText('preview-surat-keterangan', '................................................................');
  safeText('preview-rw-nama', '( ........................................ )');
  var elRw = document.getElementById('preview-rw-nama');
  if (elRw) elRw.style.textDecoration = 'none';
  safeText('preview-nama-ketua', '........................................');
  var elKetua = document.getElementById('preview-nama-ketua');
  if (elKetua) elKetua.style.textDecoration = 'none';
  safeText('preview-kota-tgl', '....................................');

  setTimeout(function() {
    window.print();
    setTimeout(function() {
      updateTemplateSuratPreview();
    }, 500);
  }, 250);
}

function resetFormSurat() {
  suratSedangDiedit = null;
  safeHide('banner-mode-edit-surat');
  var btnCetak = document.getElementById('btn-cetak-surat');
  if (btnCetak) btnCetak.innerHTML = '<i class="fa fa-print"></i> Simpan & Cetak Surat';

  safeVal('form-surat-nama', '');
  safeVal('form-surat-nik', '');
  safeVal('form-surat-tempat-lahir', '');
  safeVal('form-surat-tgl-lahir', '');
  safeVal('form-surat-pekerjaan', '');
  safeVal('form-surat-alamat', '');
  safeVal('form-surat-keperluan', '');
  safeVal('form-surat-nomor-manual', getDefaultNomorSurat());
  safeVal('form-surat-keterangan', DEFAULT_KETERANGAN_LAIN);
  safeVal('form-surat-nama-ketua-rw', '');
  var sel = document.getElementById('form-surat-warga');
  if (sel) sel.selectedIndex = 0;
  var badge = document.getElementById('form-surat-warga-badge');
  if (badge) badge.classList.add('hidden');
  updateTemplateSuratPreview();
  showToast('Formulir surat berhasil dibersihkan', 'info');
}

function parseSuratDate(val) {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  var str = String(val).trim();
  if (!str || str === '-') return null;

  // Handle dd/MM/yyyy or yyyy/MM/dd
  if (str.indexOf('/') !== -1) {
    var p = str.split('/');
    if (p.length === 3) {
      var p0 = parseInt(p[0], 10);
      var p1 = parseInt(p[1], 10);
      var p2 = parseInt(p[2], 10);
      if (p2 >= 1900) { // dd/MM/yyyy
        return new Date(p2, p1 - 1, p0);
      } else if (p0 >= 1900) { // yyyy/MM/dd
        return new Date(p0, p1 - 1, p2);
      }
    }
  }

  // Handle yyyy-MM-dd or dd-MM-yyyy
  if (str.indexOf('-') !== -1) {
    var pDash = str.split('-');
    if (pDash.length >= 3) {
      var d0 = parseInt(pDash[0], 10);
      var d1 = parseInt(pDash[1], 10);
      var d2 = parseInt(pDash[2], 10);
      if (d0 >= 1900) { // yyyy-MM-dd
        return new Date(d0, d1 - 1, d2);
      } else if (d2 >= 1900) { // dd-MM-yyyy
        return new Date(d2, d1 - 1, d0);
      }
    }
  }

  var d = new Date(str);
  if (!isNaN(d.getTime())) return d;
  return null;
}

function resetFilterSuratSemua() {
  var b = document.getElementById('filter-surat-bulan');
  var t = document.getElementById('filter-surat-tahun');
  var j = document.getElementById('filter-surat-jenis');
  var s = document.getElementById('filter-surat-search');
  if (b) b.value = '';
  if (t) t.value = '';
  if (j) j.value = '';
  if (s) s.value = '';
  filterLogSurat();
  showToast('Menampilkan seluruh arsip surat tanpa batas periode', 'info');
}

function setupFilterTahunSurat() {
  var sel = document.getElementById('filter-surat-tahun');
  if (!sel) return;
  var currentYear = new Date().getFullYear();
  var currentThnVal = sel.value || String(currentYear);
  var years = [currentYear];

  dataSuratRaw.forEach(function(item) {
    if (item.Tgl_Buat) {
      var d = parseSuratDate(item.Tgl_Buat);
      if (d && !isNaN(d.getFullYear()) && years.indexOf(d.getFullYear()) === -1) {
        years.push(d.getFullYear());
      }
    }
  });

  years.sort(function(a, b) { return b - a; });

  var optHtml = '<option value="">Semua Tahun</option>';
  years.forEach(function(yr) {
    optHtml += '<option value="' + yr + '"' + (String(yr) === String(currentThnVal) ? ' selected' : '') + '>' + yr + '</option>';
  });
  sel.innerHTML = optHtml;
  sel.value = String(currentThnVal);
}

function loadLogSurat() {
  var cached = null;
  try { var raw = sessionStorage.getItem('RT_CACHE_SURAT_LOG'); if (raw) cached = JSON.parse(raw); } catch(e) {}
  if (cached && Array.isArray(cached) && cached.length > 0) {
    dataSuratRaw = cached;
    var totS = cached.length;
    var pengS = cached.filter(function(s){ var j = (s.Jenis_Surat || '').toLowerCase(); return j.includes('pengantar') || j.includes('domisili'); }).length;
    var lainS = totS - pengS;
    if (document.getElementById('stat-surat-total')) safeText('stat-surat-total', totS + ' Berkas');
    if (document.getElementById('stat-surat-pengantar')) safeText('stat-surat-pengantar', pengS + ' Berkas');
    if (document.getElementById('stat-surat-lain')) safeText('stat-surat-lain', lainS + ' Berkas');
    var selBln = document.getElementById('filter-surat-bulan');
    if (selBln && !selBln.value) selBln.value = String(new Date().getMonth() + 1);
    setupFilterTahunSurat();
    filterLogSurat();
  } else {
    showTableLoading('tbody-surat', 8);
  }
  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    showTableEmpty('tbody-surat', 8, 'Lingkungan Google Script tidak tersedia');
    return;
  }
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          dataSuratRaw = r.data || [];
          try { sessionStorage.setItem('RT_CACHE_SURAT_LOG', JSON.stringify(dataSuratRaw)); } catch(e) {}
          var totS = dataSuratRaw.length;
          var pengS = dataSuratRaw.filter(function(s){
            var j = (s.Jenis_Surat || '').toLowerCase();
            return j.includes('pengantar') || j.includes('domisili');
          }).length;
          var lainS = totS - pengS;
          if (document.getElementById('stat-surat-total')) safeText('stat-surat-total', totS + ' Berkas');
          if (document.getElementById('stat-surat-pengantar')) safeText('stat-surat-pengantar', pengS + ' Berkas');
          if (document.getElementById('stat-surat-lain')) safeText('stat-surat-lain', lainS + ' Berkas');
          var selBln = document.getElementById('filter-surat-bulan');
          if (selBln && !selBln.value) {
            selBln.value = String(new Date().getMonth() + 1);
          }
          setupFilterTahunSurat();
          filterLogSurat();
        } else {
          showTableEmpty('tbody-surat', 8, (r && r.message) ? r.message : 'Gagal memuat log surat');
        }
      } catch(e) {
        showTableEmpty('tbody-surat', 8, 'Format data tidak sesuai');
      }
    })
    .withFailureHandler(function(err) {
      showTableEmpty('tbody-surat', 8, 'Gagal memuat surat: ' + (err.message || err));
    })
    .getAllSurat();
}

function renderLogSurat(list) {
  var tbody = document.getElementById('tbody-surat');
  if (!tbody) return;

  if (!dataSuratRaw || dataSuratRaw.length === 0) {
    showTableEmpty('tbody-surat', 8, 'Belum ada surat yang diterbitkan');
    return;
  }

  if (!list || list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-gray-500 bg-amber-50/50">' +
      '<div class="flex flex-col items-center justify-center gap-1.5">' +
      '  <i class="fa fa-info-circle text-amber-500 text-lg"></i>' +
      '  <span class="font-semibold text-gray-700">Tidak ada arsip surat untuk bulan & tahun yang dipilih</span>' +
      '  <span class="text-xs text-gray-500">Terdapat <b>' + dataSuratRaw.length + '</b> berkas surat di periode lain.</span>' +
      '  <button type="button" onclick="resetFilterSuratSemua()" class="btn btn-sm btn-secondary bg-white border border-gray-300 text-teal-700 hover:bg-teal-50 mt-1 cursor-pointer">' +
      '    <i class="fa fa-calendar-check-o mr-1"></i> Tampilkan Semua Arsip Surat' +
      '  </button>' +
      '</div></td></tr>';
    return;
  }

  var canDelete = (typeof hasAccess === 'function') ? hasAccess('surat', 'delete') : true;
  var isIssuer = (typeof isAuthorizedSuratIssuer === 'function') ? isAuthorizedSuratIssuer() : false;

  tbody.innerHTML = list.map(function(item) {
    var noSuratEsc = esc(item.No_Surat || '');
    var isPending = (item.Status || '').toLowerCase().indexOf('menunggu') !== -1;

    var statusBadge = '';
    var actionButtons = '';

    if (isPending) {
      statusBadge = '<span class="badge badge-warning bg-amber-100 text-amber-800"><i class="fa fa-clock-o mr-1"></i> Menunggu Persetujuan</span>';
      if (isIssuer) {
        actionButtons += '<button type="button" onclick="bukaModalTerbitkanPengajuan(\'' + noSuratEsc + '\')" class="btn btn-sm btn-primary bg-emerald-600 hover:bg-emerald-700 text-white mr-1 cursor-pointer shadow-xs" title="Setujui & Terbitkan Nomor Resmi"><i class="fa fa-check-circle mr-1"></i> Terbitkan</button>';
      }
      actionButtons += '<button type="button" onclick="editSuratDariLog(\'' + noSuratEsc + '\')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 mr-1 cursor-pointer" title="Edit Pengajuan"><i class="fa fa-edit"></i></button>';
    } else {
      statusBadge = '<span class="badge badge-green">' + esc(item.Status || 'Aktif') + '</span>';
      actionButtons += '<button type="button" onclick="cetakUlangSurat(\'' + noSuratEsc + '\')" class="btn btn-sm btn-secondary text-teal-700 hover:text-teal-900 mr-1 cursor-pointer" title="Cetak Ulang Surat"><i class="fa fa-print"></i></button>';
      actionButtons += '<button type="button" onclick="editSuratDariLog(\'' + noSuratEsc + '\')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 mr-1 cursor-pointer" title="Edit Surat"><i class="fa fa-edit"></i></button>';
    }

    if (canDelete) {
      actionButtons += '<button type="button" onclick="hapusSurat(\'' + noSuratEsc + '\')" class="btn btn-sm btn-secondary text-rose-600 hover:text-rose-800 cursor-pointer" title="Hapus Surat"><i class="fa fa-trash"></i></button>';
    }

    return '<tr>' +
           '<td class="font-mono text-xs font-semibold text-teal-800">' + esc(item.No_Surat || '-') + '</td>' +
           '<td><span class="badge badge-primary">' + esc(item.Jenis_Surat || 'Surat') + '</span></td>' +
           '<td class="font-medium text-gray-800">' + esc(item.Nama_Pemohon || '-') + '</td>' +
           '<td class="text-xs text-gray-600 max-w-xs truncate" title="' + esc(item.Keperluan || '') + '">' + esc(item.Keperluan || '-') + '</td>' +
           '<td class="text-xs whitespace-nowrap">' + (typeof formatTgl === 'function' ? formatTgl(item.Tgl_Buat) : (item.Tgl_Buat || '-')) + '</td>' +
           '<td class="text-xs text-gray-500">' + esc(item.Petugas || '-') + '</td>' +
           '<td>' + statusBadge + '</td>' +
           '<td class="text-center whitespace-nowrap">' + actionButtons + '</td>' +
           '</tr>';
  }).join('');
}

function bukaModalTerbitkanPengajuan(noAju) {
  var item = dataSuratRaw.find(function(s) { return s.No_Surat === noAju; });
  if (!item) return showToast('Data pengajuan tidak ditemukan', 'error');

  var blnRomawi = getRomawiBulanSurat(new Date().getMonth() + 1);
  var thn = new Date().getFullYear();
  var defaultNo = '001/RT.10/' + blnRomawi + '/' + thn;

  var customNo = prompt('Penerbitan Resmi Surat RT:\nMasukkan Nomor Surat Resmi untuk pemohon "' + (item.Nama_Pemohon || '') + '":', defaultNo);
  if (customNo === null || !customNo.trim()) return;

  showToast('Memproses penerbitan surat...', 'info');
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          showToast(r.message || 'Surat resmi berhasil diterbitkan!', 'success');
          loadLogSurat();
        } else {
          showToast(r ? r.message : 'Gagal menerbitkan surat', 'error');
        }
      } catch(e) { showToast('Gagal memproses penerbitan surat', 'error'); }
    })
    .withFailureHandler(function(err) {
      showToast('Gagal menerbitkan surat: ' + (err.message || err), 'error');
    })
    .terbitkanSuratPengajuan(noAju, customNo.trim());
}

function exportLogSuratPDF() {
  var btn = document.getElementById('btn-export-surat-pdf');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...'; }

  var filter = {
    jenis: safeVal('filter-surat-jenis'),
    bulan: safeVal('filter-surat-bulan'),
    tahun: safeVal('filter-surat-tahun')
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (!r.success) { showToast(r.message || 'Gagal membuat PDF', 'error'); return; }

        if (r.data && r.data.base64) {
          var a = document.createElement('a');
          a.href = r.data.base64;
          a.download = r.data.filename || 'Rekap_Log_Surat_RT.pdf';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }

        if (r.data && r.data.html) {
          var win = window.open('', '_blank');
          if (win) {
            win.document.write(r.data.html);
            win.document.close();
          }
        }

        showToast('Rekapitulasi log surat PDF berhasil dibuat', 'success');
      } catch(e) {
        showToast('Gagal memproses file PDF', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast('Gagal membuat PDF: ' + (err.message || err), 'error');
    })
    .exportSuratPDF(filter);
}

function filterLogSurat() {
  var jn = safeVal('filter-surat-jenis');
  var bln = safeVal('filter-surat-bulan');
  var thn = safeVal('filter-surat-tahun');
  var q = (safeVal('filter-surat-search') || '').toLowerCase().trim();

  var filtered = dataSuratRaw.filter(function(item) {
    var matchJn = !jn || (item.Jenis_Surat && item.Jenis_Surat.toLowerCase().includes(jn.toLowerCase()));
    var matchQ = !q || ((item.No_Surat || '').toLowerCase().includes(q)) ||
                       ((item.Nama_Pemohon || '').toLowerCase().includes(q)) ||
                       ((item.Keperluan || '').toLowerCase().includes(q));

    var d = parseSuratDate(item.Tgl_Buat);
    var itemBln = d ? (d.getMonth() + 1) : null;
    var itemThn = d ? d.getFullYear() : null;

    var matchBln = !bln || (itemBln === parseInt(bln, 10));
    var matchThn = !thn || (itemThn === parseInt(thn, 10));

    return matchJn && matchQ && matchBln && matchThn;
  });

  renderLogSurat(filtered);
}

function editSuratDariLog(noSurat) {
  var item = dataSuratRaw.find(function(s) { return s.No_Surat === noSurat; });
  if (!item) return showToast('Data surat tidak ditemukan', 'error');

  suratSedangDiedit = noSurat;
  safeText('label-edit-no-surat', noSurat);
  safeShow('banner-mode-edit-surat');

  var btnCetak = document.getElementById('btn-cetak-surat');
  if (btnCetak) btnCetak.innerHTML = '<i class="fa fa-save"></i> Perbarui & Cetak Surat';

  safeVal('form-surat-jenis', item.Jenis_Surat || 'Surat Keterangan');
  safeVal('form-surat-nama', item.Nama_Pemohon || '');
  var canViewLog = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(item.ID_KK, item.No_KK, item.NIK) : true;
  var dLogNik = (typeof maskIdentity === 'function') ? maskIdentity(item.NIK, canViewLog) : (item.NIK || '');
  safeVal('form-surat-nik', dLogNik);
  safeVal('form-surat-jk', item.Jenis_Kelamin || 'L');
  safeVal('form-surat-kewarganegaraan', 'Indonesia');
  safeVal('form-surat-agama', item.Agama || 'Islam');
  safeVal('form-surat-pekerjaan', item.Pekerjaan || '');
  safeVal('form-surat-alamat', item.Alamat || '');
  safeVal('form-surat-keperluan', item.Keperluan || '');
  safeVal('form-surat-berlaku-mulai', item.Berlaku_Mulai || '');
  safeVal('form-surat-berlaku-sampai', item.Berlaku_Sampai || '');
  safeVal('form-surat-keterangan', item.Keterangan_Lain || DEFAULT_KETERANGAN_LAIN);
  safeVal('form-surat-nama-ketua-rw', item.Nama_Ketua_RW || '');
  safeVal('form-surat-petugas', item.Petugas || (typeof currentUser !== 'undefined' && currentUser ? currentUser.nama : ''));
  safeVal('form-surat-nomor-manual', item.No_Surat || '');
  safeText('surat-nomor-dokumen', item.No_Surat);

  if (item.Tempat_Tanggal_Lahir) {
    var parts = item.Tempat_Tanggal_Lahir.split(',');
    if (parts.length >= 2) {
      safeVal('form-surat-tempat-lahir', parts[0].trim());
      safeVal('form-surat-tgl-lahir', parts.slice(1).join(',').trim());
    } else {
      safeVal('form-surat-tempat-lahir', item.Tempat_Tanggal_Lahir);
      safeVal('form-surat-tgl-lahir', '');
    }
  } else {
    safeVal('form-surat-tempat-lahir', '');
    safeVal('form-surat-tgl-lahir', '');
  }

  switchTab('tab-btn-surat-buat', 'tab-panel-surat-buat');
  updateTemplateSuratPreview();
  showToast('Surat ' + noSurat + ' siap diedit', 'info');
}

function batalEditSurat() {
  suratSedangDiedit = null;
  safeHide('banner-mode-edit-surat');
  var btnCetak = document.getElementById('btn-cetak-surat');
  if (btnCetak) btnCetak.innerHTML = '<i class="fa fa-print"></i> Simpan & Cetak Surat';
  resetFormSurat();
}

function simpanDanCetakSurat() {
  var jenis = safeVal('form-surat-jenis') || 'Surat Keterangan';
  var nama = safeVal('form-surat-nama').trim();
  var keperluan = safeVal('form-surat-keperluan').trim();
  var petugas = safeVal('form-surat-petugas');
  var kk = safeVal('form-surat-warga');

  if (!nama) { showToast('Nama pemohon wajib diisi', 'error'); return; }
  if (!keperluan) { showToast('Keperluan surat wajib diisi', 'error'); return; }

  var tLahir = safeVal('form-surat-tempat-lahir').trim();
  var tgLahir = safeVal('form-surat-tgl-lahir').trim();
  var ttl = '';
  if (tLahir && tgLahir) ttl = tLahir + ', ' + tgLahir;
  else if (tLahir) ttl = tLahir;
  else if (tgLahir) ttl = tgLahir;

  var manualNo = safeVal('form-surat-nomor-manual').trim() || getDefaultNomorSurat();

  var payload = {
    Jenis_Surat: jenis,
    Nama_Pemohon: nama,
    NIK: safeVal('form-surat-nik').trim(),
    Tempat_Tanggal_Lahir: ttl,
    Jenis_Kelamin: safeVal('form-surat-jk') || 'L',
    Agama: safeVal('form-surat-agama').trim() || 'Islam',
    Pekerjaan: safeVal('form-surat-pekerjaan').trim(),
    Alamat: safeVal('form-surat-alamat').trim(),
    Keperluan: keperluan,
    Berlaku_Mulai: safeVal('form-surat-berlaku-mulai').trim(),
    Berlaku_Sampai: safeVal('form-surat-berlaku-sampai').trim(),
    Keterangan_Lain: safeVal('form-surat-keterangan').trim() || DEFAULT_KETERANGAN_LAIN,
    Nama_Ketua_RW: safeVal('form-surat-nama-ketua-rw').trim(),
    Petugas: petugas,
    ID_KK: kk,
    No_Surat: manualNo
  };

  var btn = document.getElementById('btn-cetak-surat');
  var originalBtnHtml = btn ? btn.innerHTML : '<i class="fa fa-print"></i> Simpan & Cetak Surat';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Memproses...'; }

  if (suratSedangDiedit) {
    // Mode Update Surat
    google.script.run
      .withSuccessHandler(function(res) {
        if (btn) { btn.disabled = false; btn.innerHTML = originalBtnHtml; }
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            safeText('surat-nomor-dokumen', suratSedangDiedit);
            showToast(r.message || 'Surat berhasil diperbarui!', 'success');
            batalEditSurat();
            loadLogSurat();
            setTimeout(function() { window.print(); }, 400);
          } else {
            showToast(r ? r.message : 'Gagal memperbarui surat', 'error');
          }
        } catch(e) { showToast('Gagal memproses pembaruan surat', 'error'); }
      })
      .withFailureHandler(function(err) {
        if (btn) { btn.disabled = false; btn.innerHTML = originalBtnHtml; }
        showToast(err.message || 'Gagal menghubungi server', 'error');
      })
      .updateSurat(suratSedangDiedit, payload);
  } else {
    // Mode Buat Surat Baru
    google.script.run
      .withSuccessHandler(function(res) {
        if (btn) { btn.disabled = false; btn.innerHTML = originalBtnHtml; }
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            if (r.data && r.data.is_pengajuan) {
              showToast(r.message || 'Permohonan surat berhasil dikirim! Menunggu persetujuan Sekretaris / Ketua RT.', 'success');
              loadLogSurat();
              bersihkanFormSurat();
              switchTab('tab-btn-surat-log', 'tab-panel-surat-log');
            } else {
              safeText('surat-nomor-dokumen', r.data ? r.data.no_surat : manualNo);
              showToast('Nomor surat berhasil diterbitkan: ' + (r.data ? r.data.no_surat : manualNo), 'success');
              loadLogSurat();
              setTimeout(function() { window.print(); }, 400);
            }
          } else {
            showToast(r ? r.message : 'Gagal membuat surat', 'error');
          }
        } catch(e) { showToast('Gagal memproses surat', 'error'); }
      })
      .withFailureHandler(function(err) {
        if (btn) { btn.disabled = false; btn.innerHTML = originalBtnHtml; }
        showToast(err.message || 'Gagal menghubungi server', 'error');
      })
      .createSurat(payload);
  }
}

function cetakUlangSurat(noSurat) {
  var item = dataSuratRaw.find(function(s) { return s.No_Surat === noSurat; });
  if (!item) return showToast('Data surat tidak ditemukan', 'error');

  safeVal('form-surat-jenis', item.Jenis_Surat || 'Surat Keterangan');
  safeVal('form-surat-nama', item.Nama_Pemohon || '');
  var canViewLog = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(item.ID_KK, item.No_KK, item.NIK) : true;
  var dLogNik = (typeof maskIdentity === 'function') ? maskIdentity(item.NIK, canViewLog) : (item.NIK || '');
  safeVal('form-surat-nik', dLogNik);
  safeVal('form-surat-pekerjaan', item.Pekerjaan || '');
  safeVal('form-surat-alamat', item.Alamat || '');
  safeVal('form-surat-keperluan', item.Keperluan || '');
  safeVal('form-surat-keterangan', item.Keterangan_Lain || DEFAULT_KETERANGAN_LAIN);
  safeVal('form-surat-nama-ketua-rw', item.Nama_Ketua_RW || '');
  safeVal('form-surat-petugas', item.Petugas || '');
  safeVal('form-surat-nomor-manual', item.No_Surat || '');
  safeText('surat-nomor-dokumen', item.No_Surat);

  if (item.Tempat_Tanggal_Lahir) {
    var parts = item.Tempat_Tanggal_Lahir.split(',');
    if (parts.length >= 2) {
      safeVal('form-surat-tempat-lahir', parts[0].trim());
      safeVal('form-surat-tgl-lahir', parts.slice(1).join(',').trim());
    } else {
      safeVal('form-surat-tempat-lahir', item.Tempat_Tanggal_Lahir);
      safeVal('form-surat-tgl-lahir', '');
    }
  } else {
    safeVal('form-surat-tempat-lahir', '');
    safeVal('form-surat-tgl-lahir', '');
  }
  if (item.Jenis_Kelamin) safeVal('form-surat-jk', item.Jenis_Kelamin);
  if (item.Agama) safeVal('form-surat-agama', item.Agama);
  if (item.Berlaku_Mulai) safeVal('form-surat-berlaku-mulai', item.Berlaku_Mulai);
  if (item.Berlaku_Sampai) safeVal('form-surat-berlaku-sampai', item.Berlaku_Sampai);

  switchTab('tab-btn-surat-buat', 'tab-panel-surat-buat');
  updateTemplateSuratPreview();
  showToast('Memuat cetak ulang surat ' + noSurat, 'info');
  setTimeout(function() { window.print(); }, 400);
}

function hapusSurat(noSurat) {
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'surat',
      tipeAksi: 'Hapus',
      idData: noSurat,
      judulData: 'Arsip Surat No: ' + noSurat,
      onDirectExecute: function() {
        confirmDelete('Hapus arsip surat nomor ' + noSurat + '?', function() {
          google.script.run
            .withSuccessHandler(function(res) {
              try {
                var r = (typeof res === 'string') ? JSON.parse(res) : res;
                showToast(r.message || 'Surat berhasil dihapus', r.success ? 'success' : 'error');
                if (r.success) loadLogSurat();
              } catch(e){}
            })
            .withFailureHandler(function(err) {
              showToast('Gagal menghapus surat: ' + (err.message || err), 'error');
            })
            .deleteSurat(noSurat);
        });
      }
    });
    return;
  }

  confirmDelete('Hapus arsip surat nomor ' + noSurat + '?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          showToast(r.message || 'Surat berhasil dihapus', r.success ? 'success' : 'error');
          if (r.success) loadLogSurat();
        } catch(e){}
      })
      .withFailureHandler(function(err) {
        showToast('Gagal menghapus surat: ' + (err.message || err), 'error');
      })
      .deleteSurat(noSurat);
  });
}

// ── POPUP CARI WARGA PEMOHON SURAT (KK & ANGGOTA) ────────────
var listWargaDanAnggotaSurat = [];
var kategoriWargaSuratAktif = 'Semua';

function openModalCariWargaSurat() {
  var inp = document.getElementById('cari-warga-surat-input');
  if (inp) inp.value = '';
  kategoriWargaSuratAktif = 'Semua';
  updateKategoriTabSuratUI();

  if (listWargaDanAnggotaSurat.length === 0) {
    loadWargaDanAnggotaForSurat();
  } else {
    renderCariWargaSuratList(listWargaDanAnggotaSurat);
  }
  openModal('modal-cari-warga-surat');

  setTimeout(function() {
    var searchEl = document.getElementById('cari-warga-surat-input');
    if (searchEl) searchEl.focus();
  }, 100);
}

function loadWargaDanAnggotaForSurat() {
  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            listWargaDanAnggotaSurat = r.data || [];
            updateWargaCountsSurat();
            renderCariWargaSuratList(listWargaDanAnggotaSurat);
          }
        } catch(e) {
          console.error('loadWargaDanAnggotaForSurat parse error:', e);
        }
      })
      .withFailureHandler(function(e) { console.error('Gagal memuat warga surat:', e); })
      .getWargaDanAnggotaList();
  }
}

function updateWargaCountsSurat() {
  var total = listWargaDanAnggotaSurat.length;
  var countKK = listWargaDanAnggotaSurat.filter(function(w) { return w.tipe === 'Kepala Keluarga'; }).length;
  var countAngg = total - countKK;

  var elTotal = document.getElementById('count-surat-semua-warga');
  var elKK = document.getElementById('count-surat-kk-warga');
  var elAngg = document.getElementById('count-surat-anggota-warga');
  if (elTotal) elTotal.textContent = total;
  if (elKK)    elKK.textContent = countKK;
  if (elAngg)  elAngg.textContent = countAngg;
}

function setKategoriWargaSurat(kat) {
  kategoriWargaSuratAktif = kat;
  updateKategoriTabSuratUI();
  filterCariWargaSurat();
}

function updateKategoriTabSuratUI() {
  var tabSemua = document.getElementById('tab-surat-warga-semua');
  var tabKK    = document.getElementById('tab-surat-warga-kk');
  var tabAngg  = document.getElementById('tab-surat-warga-anggota');

  [tabSemua, tabKK, tabAngg].forEach(function(btn) {
    if (!btn) return;
    btn.className = 'px-3 py-1 rounded-full font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 cursor-pointer transition';
  });

  if (kategoriWargaSuratAktif === 'Semua' && tabSemua) {
    tabSemua.className = 'px-3 py-1 rounded-full font-semibold bg-teal-600 text-white cursor-pointer transition';
  } else if (kategoriWargaSuratAktif === 'Kepala Keluarga' && tabKK) {
    tabKK.className = 'px-3 py-1 rounded-full font-semibold bg-amber-500 text-white cursor-pointer transition';
  } else if (kategoriWargaSuratAktif === 'Anggota Keluarga' && tabAngg) {
    tabAngg.className = 'px-3 py-1 rounded-full font-semibold bg-blue-600 text-white cursor-pointer transition';
  }
}

function filterCariWargaSurat() {
  var q = (document.getElementById('cari-warga-surat-input')?.value || '').toLowerCase().trim();

  var filtered = listWargaDanAnggotaSurat.filter(function(w) {
    if (kategoriWargaSuratAktif === 'Kepala Keluarga' && w.tipe !== 'Kepala Keluarga') return false;
    if (kategoriWargaSuratAktif === 'Anggota Keluarga' && w.tipe === 'Kepala Keluarga') return false;

    if (!q) return true;
    var matchNama    = (w.nama || '').toLowerCase().indexOf(q) !== -1;
    var matchNIK     = (w.nik || '').toLowerCase().indexOf(q) !== -1;
    var matchRumah   = (w.no_rumah || '').toLowerCase().indexOf(q) !== -1;
    var matchKK      = (w.nama_kk || '').toLowerCase().indexOf(q) !== -1;
    var matchAlamat  = (w.alamat || '').toLowerCase().indexOf(q) !== -1;
    var matchPekerjaan = (w.pekerjaan || '').toLowerCase().indexOf(q) !== -1;
    return matchNama || matchNIK || matchRumah || matchKK || matchAlamat || matchPekerjaan;
  });

  renderCariWargaSuratList(filtered);
}

function renderCariWargaSuratList(list) {
  var container = document.getElementById('cari-warga-surat-list');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="text-center py-8 text-gray-400 text-xs">' +
      '<i class="fa fa-user-slash text-2xl mb-2 text-gray-300"></i>' +
      '<p>Tidak ada warga yang sesuai dengan pencarian.</p>' +
      '</div>';
    return;
  }

  function esc(s) {
    return String(s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
  }

  var html = '';
  list.forEach(function(w) {
    var isKK = (w.tipe === 'Kepala Keluarga');
    var badgeClass = isKK ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200';
    var iconClass  = isKK ? 'fa-crown text-amber-500' : 'fa-user text-blue-500';

    html += '<div class="flex items-center justify-between p-3 rounded-xl border border-gray-100 hover:border-teal-300 hover:bg-teal-50/30 transition bg-white gap-3">';
    html += '  <div class="flex items-start gap-3 min-w-0 flex-1">';
    html += '    <div class="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5 text-xs">';
    html += '      <i class="fa ' + iconClass + '"></i>';
    html += '    </div>';
    html += '    <div class="min-w-0 flex-1">';
    html += '      <div class="flex items-center gap-2 flex-wrap">';
    html += '        <span class="font-bold text-gray-800 text-xs sm:text-sm">' + (w.nama || '-') + '</span>';
    html += '        <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full border ' + badgeClass + '">' + (w.tipe || 'Warga') + '</span>';
    html += '      </div>';
    html += '      <div class="text-[11px] text-gray-500 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">';
    if (w.nik) {
      var canViewWargaNIK = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(w.id_kk, w.no_kk, w.nik) : true;
      var dWargaNIK = (typeof maskIdentity === 'function') ? maskIdentity(w.nik, canViewWargaNIK) : w.nik;
      html += '<span><i class="fa fa-id-card text-gray-400 mr-1"></i>NIK: ' + dWargaNIK + '</span>';
    }
    if (w.pekerjaan) html += '<span><i class="fa fa-briefcase text-gray-400 mr-1"></i>' + w.pekerjaan + '</span>';
    if (w.no_rumah || w.alamat) html += '<span><i class="fa fa-home text-gray-400 mr-1"></i>' + (w.no_rumah ? ('Rumah ' + w.no_rumah + ' - ') : '') + (w.alamat || '') + '</span>';
    if (!isKK && w.nama_kk && w.nama_kk !== '-') html += '<span class="text-gray-400">KK: ' + w.nama_kk + '</span>';
    html += '      </div>';
    html += '    </div>';
    html += '  </div>';
    html += '  <button type="button" onclick="pilihWargaSurat(\'' + esc(w.id) + '\')" ' +
            '    class="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-sm transition flex-shrink-0 cursor-pointer flex items-center gap-1">' +
            '    <i class="fa fa-check"></i> Pilih' +
            '  </button>';
    html += '</div>';
  });

  container.innerHTML = html;
}

function pilihWargaSurat(idWarga) {
  var w = listWargaDanAnggotaSurat.find(function(item) { return item.id === idWarga; });
  if (w) {
    safeVal('form-surat-nama', w.nama || '');
    var canViewSel = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(w.id_kk, w.no_kk, w.nik) : true;
    var dSelNik = (typeof maskIdentity === 'function') ? maskIdentity(w.nik, canViewSel) : (w.nik || '');
    safeVal('form-surat-nik', dSelNik);
    safeVal('form-surat-pekerjaan', w.pekerjaan || '');
    safeVal('form-surat-tempat-lahir', w.tempat_lahir || '');

    var tglLahir = w.tanggal_lahir || '';
    if (tglLahir && typeof formatTgl === 'function') {
      tglLahir = formatTgl(tglLahir);
    }
    safeVal('form-surat-tgl-lahir', tglLahir);

    var jk = w.jenis_kelamin || '';
    if (jk) {
      if (jk.toUpperCase().startsWith('P') || jk.toLowerCase() === 'perempuan') {
        safeVal('form-surat-jk', 'P');
      } else {
        safeVal('form-surat-jk', 'L');
      }
    }

    var alamatLengkap = w.alamat || '';
    if (w.no_rumah && alamatLengkap.indexOf(w.no_rumah) === -1) {
      alamatLengkap = (w.no_rumah ? ('No. ' + w.no_rumah + ', ') : '') + alamatLengkap;
    }
    safeVal('form-surat-alamat', alamatLengkap);

    // Set select dropdown
    var sel = document.getElementById('form-surat-warga');
    if (sel) {
      var targetVal = w.id_kk || w.id;
      var found = false;
      for (var i = 0; i < sel.options.length; i++) {
        if (sel.options[i].value === targetVal) {
          sel.selectedIndex = i;
          found = true;
          break;
        }
      }
      if (!found) {
        var opt = document.createElement('option');
        opt.value = targetVal;
        opt.textContent = w.nama + ' (' + (w.tipe || 'Warga') + ')';
        opt.selected = true;
        sel.appendChild(opt);
      }
    }

    // Badge info di bawah field pilih
    var badge = document.getElementById('form-surat-warga-badge');
    if (badge) {
      badge.innerHTML = '<i class="fa fa-check-circle text-teal-600 mr-1"></i>Pemohon Terpilih: <strong>' + w.nama + '</strong> (' + w.tipe + (w.nama_kk && w.nama_kk !== '-' ? ', KK: ' + w.nama_kk : '') + ')';
      badge.classList.remove('hidden');
    }

    updateTemplateSuratPreview();
    closeModal('modal-cari-warga-surat');
    showToast('Pemohon ' + w.nama + ' berhasil dimuat ke formulir surat', 'success');
  }
}