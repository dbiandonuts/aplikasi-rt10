// State Modul Arisan
var _arisanState = {
  info            : null,
  periodeAktif    : '',
  pesertaList     : [],
  kandidatUndian  : [],
  semuaSudahBayar : false,
  allKKList       : []
};

// State Canvas Roda Putar
var _wheelState = {
  canvas         : null,
  ctx            : null,
  startAngle     : 0,
  arc            : 0,
  spinTimeout    : null,
  spinAngleStart : 10,
  spinTime       : 0,
  spinTimeTotal  : 0,
  isSpinning     : false,
  colors         : [
    '#0d9488', '#f59e0b', '#3b82f6', '#ec4899', '#8b5cf6',
    '#10b981', '#f97316', '#06b6d4', '#6366f1', '#e11d48',
    '#14b8a6', '#eab308', '#2563eb', '#d946ef', '#059669'
  ]
};

var _NAMA_BULAN_LIST = [
  '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

// ── Inisialisasi Halaman ─────────────────────────────────────────
function initArisanPage() {
  try {
    var canManage = window.canUserManageModule ? window.canUserManageModule('arisan') : (typeof hasAccess === 'function' ? hasAccess('arisan', 'add') : true);
    if (!canManage) {
      safeHide('btn-atur-arisan');
      safeHide('btn-tambah-anggota-arisan');
      safeHide('btn-spin-wheel');
    }
  } catch(e) {}

  var now = new Date();
  var bln = String(now.getMonth() + 1).padStart(2, '0');
  var thn = now.getFullYear();
  _arisanState.periodeAktif = bln + '-' + thn;

  // Set default filter & form
  safeVal('filter-bulan', bln);
  safeVal('filter-tahun', thn);
  safeVal('filter-lap-bulan', bln);
  safeVal('filter-lap-tahun', thn);
  safeVal('form-atur-bulan', String(now.getMonth() + 1));
  safeVal('form-atur-tahun', thn);
  safeVal('form-undian-tgl', now.getDate());
  safeVal('form-undian-bulan', String(now.getMonth() + 1));
  safeVal('form-undian-tahun', thn);
  safeVal('bayar-tanggal', todayInput());

  updatePreviewStatusManual();
  updatePreviewStatusPemenangModal();

  // Inisialisasi Canvas Wheel
  _wheelState.canvas = document.getElementById('canvas-wheel');
  if (_wheelState.canvas) {
    _wheelState.ctx = _wheelState.canvas.getContext('2d');
  }

  // Load Data
  loadArisanInfo();
  loadDaftarPeserta();
  loadDataKKList();
}

// ── Tab Navigasi ─────────────────────────────────────────────────
function switchArisanTab(tabName) {
  var tabs = ['peserta', 'undian', 'laporan'];
  tabs.forEach(function(t) {
    var p = document.getElementById('panel-arisan-' + t);
    var b = document.getElementById('tab-btn-' + t);
    if (p) p.classList.toggle('hidden', t !== tabName);
    if (b) b.classList.toggle('active', t === tabName);
  });

  if (tabName === 'peserta') {
    loadDaftarPeserta();
  } else if (tabName === 'undian') {
    loadKandidatUndian();
  } else if (tabName === 'laporan') {
    loadLaporanArisan();
  }
}

function switchSubLap(type) {
  var isTab = (type === 'tab');
  var pTab = document.getElementById('sublap-tabungan');
  var pKas = document.getElementById('sublap-kas');
  var bTab = document.getElementById('btn-toggle-lap-tab');
  var bKas = document.getElementById('btn-toggle-lap-kas');

  if (pTab) pTab.classList.toggle('hidden', !isTab);
  if (pKas) pKas.classList.toggle('hidden', isTab);

  if (bTab) bTab.className = isTab ? 'btn btn-sm btn-primary text-xs font-semibold cursor-pointer' : 'btn btn-sm btn-secondary text-xs font-semibold cursor-pointer';
  if (bKas) bKas.className = !isTab ? 'btn btn-sm btn-primary text-xs font-semibold cursor-pointer' : 'btn btn-sm btn-secondary text-xs font-semibold cursor-pointer';

  loadLaporanArisan();
}

function clearArisanCache() {
  try {
    sessionStorage.removeItem('RT_CACHE_ARISAN_INFO');
    for (var k in sessionStorage) {
      if (k.indexOf('RT_CACHE_ARISAN_PESERTA_') === 0) sessionStorage.removeItem(k);
    }
  } catch(e) {}
}

// ── 1. Load Info Arisan & Atur Arisan (dengan SWR Instant Cache) ──
function loadArisanInfo() {
  // SWR: Tampilkan data info instan jika ada
  try {
    var raw = sessionStorage.getItem('RT_CACHE_ARISAN_INFO');
    if (raw) {
      var cached = JSON.parse(raw);
      if (cached && cached.info) {
        _arisanState.info = cached.info;
        renderArisanStats(cached);
      }
    }
  } catch(eCache) {}

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && r.data) {
          try { sessionStorage.setItem('RT_CACHE_ARISAN_INFO', JSON.stringify(r.data)); } catch(e) {}
          _arisanState.info = r.data.info || {};
          renderArisanStats(r.data);
        }
      } catch(e){}
    })
    .getArisanInfo();
}

function renderArisanStats(d) {
  var info = d.info || {};
  var tarif = Number(info.Nominal_Per_Putaran || 50000);
  safeText('stat-arisan-tarif', formatRp(tarif));

  var blnMulai = _NAMA_BULAN_LIST[Number(info.Bulan_Mulai || 11)] || 'November';
  safeText('stat-arisan-mulai', 'Mulai: ' + blnMulai + ' ' + (info.Tahun_Mulai || 2026));

  safeText('stat-arisan-total-slot', (d.total_peserta || 0) + ' Peserta');
  safeText('stat-arisan-sudah-dapat', (d.total_dapat || 0) + ' Peserta');
  safeText('stat-arisan-belum-dapat', (d.total_belum_dapat || 0) + ' Peserta');
  safeText('stat-arisan-putaran', 'Putaran Ke-' + (info.Putaran_Ke || 1));

  var elBadge = document.getElementById('stat-arisan-status-badge');
  if (elBadge) {
    if (d.is_semua_dapat) {
      elBadge.innerHTML = '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800"><i class="fa fa-flag-checkered mr-1"></i> Siklus Selesai</span>';
    } else {
      elBadge.innerHTML = '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700"><i class="fa fa-spinner fa-spin mr-1"></i> Siklus Berjalan</span>';
    }
  }

  // Render Banner Ketentuan & Status Putaran
  renderBannerStatusPutaran(d);
}

function renderBannerStatusPutaran(d) {
  var el = document.getElementById('banner-status-putaran-arisan');
  if (!el) return;
  var info = d.info || {};
  var tarif = Number(info.Nominal_Per_Putaran || 50000);
  var putaranKe = Number(info.Putaran_Ke || 1);
  var isSemuaDapat = !!d.is_semua_dapat;
  var totalPeserta = d.total_peserta || 0;
  var totalDapat = d.total_dapat || 0;

  if (isSemuaDapat && totalPeserta > 0) {
    el.innerHTML = '<div class="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-gradient-to-r from-amber-500/15 via-amber-400/20 to-emerald-500/15 border-2 border-amber-300 rounded-2xl p-4 shadow-sm">' +
      '<div class="flex items-start gap-3.5">' +
        '<div class="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-bold text-xl shrink-0 shadow-sm">' +
          '<i class="fa fa-trophy"></i>' +
        '</div>' +
        '<div>' +
          '<div class="flex items-center gap-2 flex-wrap">' +
            '<h4 class="font-extrabold text-gray-900 text-sm sm:text-base">Putaran Ke-' + putaranKe + ' Selesai!</h4>' +
            '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-200 text-amber-900 border border-amber-300">1 Putaran Rampung</span>' +
          '</div>' +
          '<p class="text-xs text-gray-700 mt-1 leading-relaxed">' +
            'Seluruh <strong>' + totalPeserta + ' peserta</strong> telah memperoleh arisan. Sesuai ketentuan, 1 putaran arisan telah rampung dan Anda kini dapat membuat <strong>putaran baru</strong> dengan pengaturan arisan (tarif & periode) yang baru.' +
          '</p>' +
        '</div>' +
      '</div>' +
      '<button type="button" onclick="bukaModalMulaiPutaranBaru()" class="btn btn-primary text-xs sm:text-sm font-bold py-2.5 px-4 rounded-xl shrink-0 shadow-md flex items-center justify-center gap-2 cursor-pointer bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700">' +
        '<i class="fa fa-sync-alt"></i> Buat Putaran Baru' +
      '</button>' +
    '</div>';
  } else {
    el.innerHTML = '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-teal-50/80 border border-teal-200 rounded-2xl p-3.5 text-xs text-teal-950 shadow-xs">' +
      '<div class="flex items-start sm:items-center gap-2.5">' +
        '<i class="fa fa-circle-info text-teal-600 text-base shrink-0 mt-0.5 sm:mt-0"></i>' +
        '<div>' +
          '<span class="font-bold text-teal-900">Ketentuan Arisan (Putaran Ke-' + putaranKe + '):</span> ' +
          'Aturan arisan (Tarif <strong>' + formatRp(tarif) + '</strong>) berlaku mengikat sampai dengan seluruh peserta mendapatkan arisan (1 putaran selesai). ' +
          'Peserta yang telah mendapatkan arisan <strong>wajib mengikuti dan membayar arisan setiap bulan</strong> sampai seluruh putaran selesai.' +
        '</div>' +
      '</div>' +
      '<div class="shrink-0 text-right">' +
        '<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-teal-100 text-teal-800 border border-teal-200">' +
          '<i class="fa fa-hourglass-half mr-1 text-[10px]"></i> ' + totalDapat + ' / ' + totalPeserta + ' Sudah Dapat' +
        '</span>' +
      '</div>' +
    '</div>';
  }
}

function bukaModalMulaiPutaranBaru() {
  if (!_arisanState.info) return;
  var currentPutaran = Number(_arisanState.info.Putaran_Ke || 1);
  var putaranBerikutnya = currentPutaran + 1;
  safeText('label-putaran-baru-nomor', 'Putaran Ke-' + putaranBerikutnya);

  var now = new Date();
  var blnNext = now.getMonth() + 2;
  var thnNext = now.getFullYear();
  if (blnNext > 12) { blnNext = 1; thnNext++; }

  safeVal('form-putaran-baru-bulan', blnNext);
  safeVal('form-putaran-baru-tahun', thnNext);
  safeVal('form-putaran-baru-tarif', _arisanState.info.Nominal_Per_Putaran || 50000);

  openModal('modal-mulai-putaran-baru');
}

function simpanPutaranBaruAction() {
  var bln = safeVal('form-putaran-baru-bulan');
  var thn = safeVal('form-putaran-baru-tahun');
  var tarif = Number(safeVal('form-putaran-baru-tarif'));

  if (!tarif || tarif <= 0) {
    showToast('Tarif arisan baru harus berupa nominal lebih besar dari 0', 'error');
    return;
  }

  var btn = document.getElementById('btn-save-putaran-baru');
  if (btn) btn.disabled = true;

  var payload = {
    Bulan_Mulai        : bln,
    Tahun_Mulai        : thn,
    Nominal_Per_Putaran: tarif
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) btn.disabled = false;
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          clearArisanCache();
          closeModal('modal-mulai-putaran-baru');
          loadArisanInfo();
          loadDaftarPeserta();
          loadKandidatUndian();
        }
      } catch(e){}
    })
    .resetSiklusArisan(payload);
}

function openModalAturArisan() {
  if (_arisanState.info) {
    safeVal('form-atur-bulan', _arisanState.info.Bulan_Mulai || (new Date().getMonth() + 1));
    safeVal('form-atur-tahun', _arisanState.info.Tahun_Mulai || new Date().getFullYear());
    safeVal('form-atur-tarif', _arisanState.info.Nominal_Per_Putaran || 50000);
  }
  openModal('modal-atur-arisan');
}

function simpanPengaturanArisanAction() {
  var bln = safeVal('form-atur-bulan');
  var thn = safeVal('form-atur-tahun');
  var tarif = Number(safeVal('form-atur-tarif'));

  if (!tarif || tarif <= 0) { showToast('Tarif arisan harus lebih besar dari 0', 'error'); return; }

  var btn = document.getElementById('btn-save-pengaturan');
  if (btn) btn.disabled = true;

  var payload = {
    Bulan_Mulai        : bln,
    Tahun_Mulai        : thn,
    Nominal_Per_Putaran: tarif
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) btn.disabled = false;
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          clearArisanCache();
          closeModal('modal-atur-arisan');
          loadArisanInfo();
          loadDaftarPeserta();
        }
      } catch(e){}
    })
    .simpanPengaturanArisan(payload);
}

// ── 2. Tambah Anggota Arisan & Pop-up Cari KK ─────────────────────
function loadDataKKList() {
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          _arisanState.allKKList = r.data || [];
        }
      } catch(e){}
    })
    .getWargaList();
}

function bukaModalCariKKArisan() {
  renderListCariKKArisan(_arisanState.allKKList);
  safeVal('input-search-kk-modal', '');
  var m = document.getElementById('modal-cari-kk-arisan');
  if (m) {
    m.style.zIndex = '99999';
  }
  openModal('modal-cari-kk-arisan');
  setTimeout(function() {
    var inp = document.getElementById('input-search-kk-modal');
    if (inp) inp.focus();
  }, 100);
}

function renderListCariKKArisan(list) {
  var c = document.getElementById('list-cari-kk-arisan-container');
  if (!c) return;

  if (!list || list.length === 0) {
    c.innerHTML = '<div class="text-center py-8 text-gray-400 text-xs">Tidak ada data Kepala Keluarga yang cocok.</div>';
    return;
  }

  c.innerHTML = list.map(function(w) {
    var nama = w.Nama_Kepala || w.Nama_Warga || w.Nama || '';
    var idKK = w.ID_KK || w.id || '';
    var noKK = w.Nomor_KK || idKK;
    var rm = w.No_Rumah ? 'Rumah: ' + w.No_Rumah : '';

    return '<div class="flex items-center justify-between p-2.5 hover:bg-teal-50/70 rounded-xl transition cursor-pointer" onclick="pilihKKArisanDanTutupModal(\'' + idKK + '\', \'' + nama + '\', \'' + noKK + '\', \'' + (w.No_Rumah || '') + '\')">' +
      '<div>' +
        '<div class="font-bold text-gray-800 text-xs">' + nama + '</div>' +
        '<div class="text-[11px] text-gray-400">No. KK: ' + noKK + (rm ? ' &bull; ' + rm : '') + '</div>' +
      '</div>' +
      '<button type="button" class="btn btn-sm btn-primary text-[11px] py-1 px-2.5">Pilih</button>' +
    '</div>';
  }).join('');
}

function filterListCariKKArisan() {
  var q = (safeVal('input-search-kk-modal') || '').toLowerCase().trim();
  var filtered = _arisanState.allKKList.filter(function(w) {
    var nama = (w.Nama_Kepala || w.Nama_Warga || w.Nama || '').toLowerCase();
    var idKK = (w.ID_KK || w.id || '').toLowerCase();
    var noKK = (w.Nomor_KK || '').toLowerCase();
    var rm = (w.No_Rumah || '').toLowerCase();
    return !q || nama.indexOf(q) !== -1 || idKK.indexOf(q) !== -1 || noKK.indexOf(q) !== -1 || rm.indexOf(q) !== -1;
  });
  renderListCariKKArisan(filtered);
}

function pilihKKArisanDanTutupModal(idKK, nama, noKK, noRumah) {
  closeModal('modal-cari-kk-arisan');
  safeVal('form-tambah-id-kk', idKK);
  safeVal('form-tambah-no-kk', noKK);
  safeVal('form-tambah-nama-kk', nama);

  // Inisialisasi nama dalam arisan (nama peserta) = nama KK secara default
  var curNamaPeserta = safeVal('form-tambah-nama-peserta');
  if (!curNamaPeserta) {
    safeVal('form-tambah-nama-peserta', nama);
  }

  var detailText = 'KK Terpilih: ' + nama + ' (No. KK: ' + noKK + (noRumah ? ', No. Rumah: ' + noRumah : '') + ')';
  safeText('label-kk-terpilih-detail', detailText);

  updateSimulasiNamaArisan();
}

function updateSimulasiNamaArisan() {
  var nama = (safeVal('form-tambah-nama-peserta') || '').trim();
  var jumlah = parseInt(safeVal('form-tambah-jumlah') || 1, 10);
  if (isNaN(jumlah) || jumlah < 1) jumlah = 1;

  if (!nama) {
    safeText('simulasi-nama-peserta-arisan', 'Masukkan nama dalam arisan terlebih dahulu');
    return;
  }

  var names = [];
  for (var i = 1; i <= jumlah; i++) {
    names.push(nama + ' ' + i);
  }

  safeText('simulasi-nama-peserta-arisan', names.join(', ') + ' (' + jumlah + ' Slot Arisan)');
}

function openModalTambahAnggotaArisan() {
  safeVal('form-tambah-id-kk', '');
  safeVal('form-tambah-no-kk', '');
  safeVal('form-tambah-nama-kk', '');
  safeVal('form-tambah-nama-peserta', '');
  safeVal('form-tambah-jumlah', '1');
  safeText('label-kk-terpilih-detail', 'Belum ada KK yang dipilih.');
  safeText('simulasi-nama-peserta-arisan', '-');

  openModal('modal-tambah-anggota');
}
window.openModalTambahAnggotaArisan = openModalTambahAnggotaArisan;

function simpanAnggotaArisanAction() {
  var idKK = safeVal('form-tambah-id-kk');
  var namaKK = safeVal('form-tambah-nama-kk');
  var noKK = safeVal('form-tambah-no-kk');
  var namaPeserta = safeVal('form-tambah-nama-peserta').trim();
  var jumlah = safeVal('form-tambah-jumlah');

  if (!idKK) { showToast('Pilih Kepala Keluarga (KK) terlebih dahulu', 'error'); return; }
  if (!namaPeserta) { showToast('Nama dalam arisan (nama peserta) wajib diisi', 'error'); return; }
  if (!jumlah || jumlah < 1) { showToast('Jumlah arisan yang diikuti minimal 1', 'error'); return; }

  var btn = document.getElementById('btn-submit-tambah-anggota');
  if (btn) btn.disabled = true;

  var payload = {
    id_kk        : idKK,
    nama_kk      : namaKK,
    nomor_kk     : noKK,
    nama_peserta : namaPeserta,
    jumlah_arisan: jumlah
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) btn.disabled = false;
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-tambah-anggota');
          loadArisanInfo();
          loadDaftarPeserta();
        }
      } catch(e){}
    })
    .tambahAnggotaArisan(payload);
}

// ── 3. Daftar Peserta Arisan (Tabel Utama dengan SWR Cache) ──────
function loadDaftarPeserta() {
  var bln = safeVal('filter-bulan') || '11';
  var thn = safeVal('filter-tahun') || '2026';
  var periode = bln + '-' + thn;
  _arisanState.periodeAktif = periode;

  safeText('label-periode-tabel', periode);

  var cacheKey = 'RT_CACHE_ARISAN_PESERTA_' + periode;
  var hasCache = false;
  try {
    var raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      var cached = JSON.parse(raw);
      if (cached && cached.list) {
        _arisanState.pesertaList = cached.list || [];
        renderSummaryPeserta(cached.summary || {});
        renderPesertaTable(_arisanState.pesertaList);
        hasCache = true;
      }
    }
  } catch(eCache) {}

  var tbody = document.getElementById('tbody-peserta-arisan');
  if (!hasCache && tbody) tbody.innerHTML = '<tr><td colspan="7" class="text-center py-8 text-gray-400 text-xs"><div class="spinner"></div></td></tr>';

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && r.data) {
          try { sessionStorage.setItem(cacheKey, JSON.stringify(r.data)); } catch(e) {}
          _arisanState.pesertaList = r.data.list || [];
          renderSummaryPeserta(r.data.summary || {});
          renderPesertaTable(_arisanState.pesertaList);
        }
      } catch(e){}
    })
    .getDaftarPesertaArisan(periode);
}

function perbaikiDataArisanAction() {
  showToast('Memperbaiki struktur tabel arisan dan data peserta...', 'info');
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        loadArisanInfo();
        loadDaftarPeserta();
        try { loadKandidatUndian(); } catch(eK) {}
      } catch(e) {
        loadDaftarPeserta();
      }
    })
    .withFailureHandler(function(err) {
      showToast('Gagal perbaiki arisan: ' + (err.message || err), 'error');
    })
    .perbaikiStrukturTabelArisan();
}

function renderSummaryPeserta(s) {
  _arisanState.semuaSudahBayar = !!s.semua_sudah_bayar;

  safeText('sum-sudah-bayar', (s.total_sudah_bayar || 0) + ' Peserta');
  safeText('sum-nominal-sudah', formatRp(s.total_uang_masuk || 0));

  safeText('sum-belum-bayar', (s.total_belum_bayar || 0) + ' Peserta');
  safeText('sum-nominal-belum', formatRp((s.total_belum_bayar || 0) * (_arisanState.info ? _arisanState.info.Nominal_Per_Putaran : 50000)));

  safeText('sum-talangan-kas', formatRp(s.total_talangan_kas || 0));
  safeText('sum-potong-tabungan', formatRp(s.total_potong_tab || 0));

  // Banner Syarat Undian
  var banner = document.getElementById('banner-syarat-undian');
  var icon = document.getElementById('icon-syarat-undian');
  var text = document.getElementById('text-syarat-undian');

  if (banner && text) {
    if (s.total_peserta === 0) {
      banner.className = 'mb-4 p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 bg-gray-50 border-gray-200 text-gray-600';
      if (icon) icon.className = 'fa fa-info-circle text-base text-gray-400';
      text.innerHTML = 'Belum ada peserta arisan yang terdaftar. Silakan tambahkan anggota arisan terlebih dahulu.';
    } else if (s.semua_sudah_bayar) {
      banner.className = 'mb-4 p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 bg-emerald-50 border-emerald-200 text-emerald-900';
      if (icon) icon.className = 'fa fa-check-circle text-base text-emerald-600';
      text.innerHTML = '<strong>Semua peserta telah membayar arisan bulan ini (' + s.total_sudah_bayar + ' peserta)!</strong> Arisan siap diundi pada tab Undian & Roda Putar.';
    } else {
      banner.className = 'mb-4 p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 bg-rose-50 border-rose-200 text-rose-900';
      if (icon) icon.className = 'fa fa-exclamation-triangle text-base text-rose-600';
      text.innerHTML = '<strong>Perhatian:</strong> Masih ada <strong>' + s.total_belum_bayar + ' peserta</strong> yang belum membayar arisan bulan ini. <em>Arisan baru diundi setelah seluruh peserta membayar.</em>';
    }
  }
}

function renderPesertaTable(list) {
  var tbody = document.getElementById('tbody-peserta-arisan');
  if (!tbody) return;

  safeText('label-total-tabel', (list ? list.length : 0) + ' Peserta');

  if (!list || list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-8 text-gray-400 text-xs">' +
      '<i class="fa fa-info-circle mr-1 text-gray-300 text-lg"></i><br>Belum ada data peserta arisan terdaftar.' +
      '</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(function(item, idx) {
    // 1. Sanitasi Nama KK & Nama Anggota / Peserta
    var rawNamaKK = String(item.nama_kk || '').trim();
    var rawNamaAnggota = String(item.nama_anggota || item.nama_peserta || '').trim();
    var rawNamaPeserta = String(item.nama_peserta || '').trim();
    var slotKe = parseInt(item.slot_ke || 1, 10);
    if (isNaN(slotKe) || slotKe < 1) slotKe = 1;

    // Bersihkan jika ada kode KK- yang menyusup ke kolom nama
    if (rawNamaAnggota.indexOf('KK-') === 0) rawNamaAnggota = '';
    if (rawNamaPeserta.indexOf('KK-') === 0) rawNamaPeserta = '';
    if (rawNamaKK.indexOf('KK-') === 0) rawNamaKK = '';

    // Deteksi jika status_arisan ternyata nama orang (misal ANTO / agus)
    var rawStatusArisan = String(item.status_arisan || '').trim();
    var lowerSt = rawStatusArisan.toLowerCase();
    var isKeyword = (lowerSt === 'belum mendapat arisan' || lowerSt === 'belum' || lowerSt === 'belum menang' ||
                     lowerSt.indexOf('dapat arisan tanggal') !== -1 ||
                     lowerSt.indexOf('dapat') !== -1 || lowerSt.indexOf('menang') !== -1 || lowerSt === 'sudah');

    var namaDasar = rawNamaPeserta || rawNamaKK || (rawNamaAnggota ? rawNamaAnggota.replace(/\s+\d+$/, '').trim() : '');
    if (!isKeyword && rawStatusArisan) {
      if (!namaDasar || namaDasar === 'Peserta') namaDasar = rawStatusArisan.replace(/\s+\d+$/, '').trim();
      rawStatusArisan = 'belum mendapat arisan';
      lowerSt = 'belum mendapat arisan';
    }
    if (!namaDasar) namaDasar = 'Peserta';

    var displayNamaKK = rawNamaKK || namaDasar;
    var displayNamaAnggota = rawNamaAnggota || (namaDasar + ' ' + slotKe);
    var canViewArisanKK = window.canViewFullIdentity ? window.canViewFullIdentity(item.id_kk, item.nomor_kk) : true;
    var rawNomorKK = (item.nomor_kk && item.nomor_kk !== '-' && item.nomor_kk.indexOf('KK-') !== 0) ? item.nomor_kk : (item.id_kk || '-');
    var displayNomorKK = window.maskIdentity ? window.maskIdentity(rawNomorKK, canViewArisanKK) : rawNomorKK;

    var isSudahBayar = (item.status_bayar === 'sudah dibayar');
    var isDapatReal = !!item.is_dapat && isKeyword && (lowerSt.indexOf('dapat') !== -1 || lowerSt.indexOf('menang') !== -1 || lowerSt === 'sudah');

    var badgeBayar = isSudahBayar
      ? '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200"><i class="fa fa-check-circle mr-1"></i> sudah dibayar</span>'
      : (isDapatReal
          ? '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200"><i class="fa fa-clock mr-1"></i> belum dibayar</span><span class="inline-flex items-center gap-1 text-[10px] text-amber-800 font-bold bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md mt-1"><i class="fa fa-exclamation-circle text-[9px] text-amber-600"></i> Wajib Bayar Tiap Bulan</span>'
          : '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200"><i class="fa fa-clock mr-1"></i> belum dibayar</span>');

    // 2. Status arisan badge
    var badgeArisan = '';
    if (isDapatReal && rawStatusArisan !== 'belum mendapat arisan') {
      badgeArisan = '<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 shadow-xs"><i class="fa fa-trophy mr-1 text-amber-600 text-xs"></i> ' + rawStatusArisan + '</span>';
    } else {
      badgeArisan = '<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">belum mendapat arisan</span>';
    }

    // 3. Format metode bayar badge
    var badgeMetode = '<span class="text-gray-400 text-xs font-medium">-</span>';
    if (isSudahBayar) {
      if (item.metode_pembayaran === 'talangan kas') {
        badgeMetode = '<span class="badge badge-yellow text-xs font-semibold px-2 py-0.5"><i class="fa fa-hand-holding-usd mr-1 text-[10px]"></i> talangan kas</span>';
      } else if (item.metode_pembayaran === 'ambil tabungan') {
        badgeMetode = '<span class="badge badge-teal text-xs font-semibold px-2 py-0.5"><i class="fa fa-piggy-bank mr-1 text-[10px]"></i> ambil tabungan</span>';
      } else {
        badgeMetode = '<span class="badge badge-green text-xs font-semibold px-2 py-0.5"><i class="fa fa-money-bill-wave mr-1 text-[10px]"></i> cash/tunai</span>';
      }
    }

    // 4. Tombol Aksi: [Bayar], [Edit], [Tetapkan Pemenang]
    var btnBayar = !isSudahBayar
      ? '<button type="button" onclick="bukaModalBayarArisan(\'' + item.id_aa + '\')" class="btn btn-sm btn-primary text-[11px] py-1 px-2.5 font-semibold cursor-pointer"><i class="fa fa-wallet mr-1"></i> Bayar</button>'
      : '';

    var btnEdit = isSudahBayar
      ? '<button type="button" onclick="bukaModalEditArisan(\'' + item.id_setoran + '\')" class="btn btn-sm btn-secondary text-gray-700 text-[11px] py-1 px-2 cursor-pointer" title="Edit metode pembayaran"><i class="fa fa-edit mr-1"></i> Edit</button>'
      : '';

    var btnMenang = !isDapatReal
      ? '<button type="button" onclick="bukaModalTetapkanPemenang(\'' + item.id_aa + '\')" class="btn btn-sm btn-secondary text-amber-700 hover:text-amber-900 border-amber-300 bg-amber-50 text-[11px] py-1 px-2 cursor-pointer" title="Tetapkan sebagai pemenang arisan"><i class="fa fa-award mr-1 text-amber-600"></i> Tetapkan Pemenang</button>'
      : '<button type="button" onclick="batalkanPemenangAction(\'' + item.id_aa + '\', \'' + displayNamaAnggota + '\')" class="btn btn-sm btn-secondary text-rose-600 text-[10px] py-1 px-2 cursor-pointer inline-flex items-center gap-1" title="Batalkan status dapat arisan"><i class="fa fa-undo"></i> Batal Menang</button>';

    var btnHapusSlot = (!isDapatReal && !isSudahBayar)
      ? '<button type="button" onclick="hapusSlotPesertaAction(\'' + item.id_aa + '\', \'' + displayNamaAnggota + '\')" class="btn btn-sm btn-secondary text-rose-500 hover:text-rose-700 text-[10px] p-1 ml-1" title="Hapus slot peserta"><i class="fa fa-trash"></i></button>'
      : '';

    var canManage = window.canUserManageModule ? window.canUserManageModule('arisan') : (typeof hasAccess === 'function' ? hasAccess('arisan', 'add') : true);
    if (!canManage) {
      btnBayar = '';
      btnEdit = '';
      btnMenang = '';
      btnHapusSlot = '';
    }
    var aksiBtnsCombined = btnBayar + btnEdit + btnMenang + btnHapusSlot;
    if (!aksiBtnsCombined) aksiBtnsCombined = '<span class="text-gray-400 text-xs">-</span>';

    return '<tr>' +
      '<td class="text-center font-bold text-gray-400">' + (idx + 1) + '</td>' +
      '<td>' +
        '<div class="font-extrabold text-gray-900 text-sm">' + displayNamaKK + '</div>' +
        '<div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 text-xs font-bold border border-teal-200 mt-0.5">' +
          '<i class="fa fa-ticket-alt text-[10px] text-teal-600"></i>' +
          '<span>' + displayNamaAnggota + '</span>' +
        '</div>' +
        '<div class="text-[10px] text-gray-400 mt-0.5">No. KK: ' + displayNomorKK + '</div>' +
      '</td>' +
      '<td class="text-right font-bold text-gray-800">' + formatRp(item.tarif) + '</td>' +
      '<td class="text-center">' + badgeBayar + '</td>' +
      '<td class="text-center">' + badgeMetode + '</td>' +
      '<td>' + badgeArisan + '</td>' +
      '<td class="text-center">' +
        '<div class="flex items-center justify-center gap-1.5 flex-wrap">' +
          aksiBtnsCombined +
        '</div>' +
      '</td>' +
    '</tr>';
  }).join('');
}

function filterPesertaTable() {
  var q = (safeVal('search-peserta') || '').toLowerCase().trim();
  var stBayar = safeVal('filter-status-bayar');
  var stArisan = safeVal('filter-status-arisan');

  var filtered = _arisanState.pesertaList.filter(function(p) {
    var matchQ = !q || p.nama_anggota.toLowerCase().indexOf(q) !== -1 ||
                 p.nama_kk.toLowerCase().indexOf(q) !== -1 ||
                 p.nomor_kk.toLowerCase().indexOf(q) !== -1;

    var matchBayar = !stBayar || p.status_bayar === stBayar;

    var matchArisan = true;
    if (stArisan === 'belum mendapat arisan') {
      matchArisan = !p.is_dapat;
    } else if (stArisan === 'dapat arisan') {
      matchArisan = p.is_dapat;
    }

    return matchQ && matchBayar && matchArisan;
  });

  renderPesertaTable(filtered);
}

// ── 4. Aksi Bayar & Aksi Edit ────────────────────────────────────
function bukaModalBayarArisan(idAA) {
  var item = _arisanState.pesertaList.find(function(p){ return p.id_aa === idAA; });
  if (!item) return;

  safeVal('bayar-id-aa', item.id_aa);
  safeText('bayar-nama-kk', item.nama_kk);
  safeText('bayar-nama-arisan', item.nama_anggota);
  safeText('bayar-periode', _arisanState.periodeAktif);
  safeText('bayar-tarif', formatRp(item.tarif));
  safeVal('bayar-tanggal', todayInput());

  var btn = document.getElementById('btn-save-bayar');
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = '<i class="fa fa-check mr-1"></i> Simpan Pembayaran';
  }

  var radios = document.getElementsByName('radio-metode-bayar');
  if (radios.length > 0) radios[0].checked = true;

  toggleMetodeBayarBayar();
  openModal('modal-bayar-arisan');

  // Load Saldo Tabungan KK
  loadSaldoTabunganKK(item.id_kk, item.nama_kk, item.tarif, 'bayar');
}

function toggleMetodeBayarBayar() {
  var val = getRadioValue('radio-metode-bayar');
  var box = document.getElementById('box-info-saldo-bayar');
  if (box) {
    box.classList.toggle('hidden', val !== 'ambil tabungan');
  }
}

function simpanBayarArisanAction() {
  var idAA = safeVal('bayar-id-aa');
  var metode = getRadioValue('radio-metode-bayar');
  var tgl = safeVal('bayar-tanggal') || todayString();

  if (!idAA) return;

  var btn = document.getElementById('btn-save-bayar');
  var origHtml = btn ? btn.innerHTML : '<i class="fa fa-check mr-1"></i> Simpan Pembayaran';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Proses simpan...';
  }

  var payload = {
    id_aa         : idAA,
    periode       : _arisanState.periodeAktif,
    metode_bayar  : metode,
    tanggal_bayar : tgl
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-bayar-arisan');
          loadDaftarPeserta();
          loadArisanInfo();
        }
      } catch(e){}
    })
    .withFailureHandler(function(err) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
      showToast('Gagal memproses pembayaran: ' + (err.message || err), 'error');
    })
    .bayarArisanPeserta(payload);
}

function bukaModalEditArisan(idSetoran) {
  var item = _arisanState.pesertaList.find(function(p){ return p.id_setoran === idSetoran; });
  if (!item) return;

  safeVal('edit-id-setoran', item.id_setoran);
  safeVal('edit-id-kk', item.id_kk);
  // Data lain ditampilkan secara readonly / disabled sesuai permintaan user
  safeVal('edit-nama-kk', item.nama_kk);
  safeVal('edit-nama-arisan', item.nama_anggota);
  safeVal('edit-tarif', formatRp(item.tarif));
  safeVal('edit-periode', _arisanState.periodeAktif);

  var curMetode = item.metode_pembayaran || 'cash/tunai';
  var radios = document.getElementsByName('radio-metode-edit');
  for (var i = 0; i < radios.length; i++) {
    radios[i].checked = (radios[i].value === curMetode);
  }

  toggleMetodeBayarEdit();
  openModal('modal-edit-arisan');

  loadSaldoTabunganKK(item.id_kk, item.nama_kk, item.tarif, 'edit');
}

function toggleMetodeBayarEdit() {
  var val = getRadioValue('radio-metode-edit');
  var box = document.getElementById('box-info-saldo-edit');
  if (box) {
    box.classList.toggle('hidden', val !== 'ambil tabungan');
  }
}

function simpanEditArisanAction() {
  var idSetoran = safeVal('edit-id-setoran');
  var metodeBaru = getRadioValue('radio-metode-edit');

  if (!idSetoran) return;

  var btn = document.getElementById('btn-save-edit');
  var origHtml = btn ? btn.innerHTML : '<i class="fa fa-check mr-1"></i> Simpan Perubahan';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Proses simpan...';
  }

  var payload = {
    id_setoran        : idSetoran,
    metode_bayar_baru : metodeBaru
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-edit-arisan');
          loadDaftarPeserta();
          loadArisanInfo();
        }
      } catch(e){}
    })
    .withFailureHandler(function(err) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = origHtml;
      }
      showToast('Gagal mengubah metode: ' + (err.message || err), 'error');
    })
    .editPembayaranArisan(payload);
}

function konfirmasiBatalkanPembayaranArisan() {
  var idSetoran = safeVal('edit-id-setoran');
  var nama = safeVal('edit-nama-arisan') || safeVal('edit-nama-kk');
  if (!idSetoran) return;

  confirmDelete('Batalkan pembayaran arisan untuk peserta "' + nama + '"?<br><span class="text-xs text-rose-600 mt-2 block font-medium">• Status arisan peserta akan kembali menjadi "Belum Bayar".<br>• Transaksi terkait (Ambil Tabungan / Talangan Kas) akan otomatis dibatalkan dan saldo dikembalikan secara utuh.</span>', function() {
    var btn = document.getElementById('btn-batal-bayar-arisan');
    var origH = btn ? btn.innerHTML : '<i class="fa fa-undo"></i> Batalkan Pembayaran';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Membatalkan...';
    }
    google.script.run
      .withSuccessHandler(function(res) {
        if (btn) { btn.disabled = false; btn.innerHTML = origH; }
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            closeModal('modal-edit-arisan');
            loadDaftarPeserta();
            loadArisanInfo();
          }
        } catch(e){}
      })
      .withFailureHandler(function(err) {
        if (btn) { btn.disabled = false; btn.innerHTML = origH; }
        showToast('Gagal membatalkan pembayaran: ' + (err.message || err), 'error');
      })
      .batalkanPembayaranArisan(idSetoran, 'Dibatalkan oleh pengurus di menu arisan');
  }, 'Batalkan Pembayaran Arisan');
}

function loadSaldoTabunganKK(idKK, namaKK, tarif, prefix) {
  safeText('saldo-' + prefix + '-kk-nama', namaKK);
  safeText('saldo-' + prefix + '-nominal', 'Memeriksa...');
  safeText('saldo-' + prefix + '-msg', '');

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && r.data.has_rekening) {
          var saldo = Number(r.data.saldo || 0);
          safeText('saldo-' + prefix + '-nominal', formatRp(saldo));
          var elMsg = document.getElementById('saldo-' + prefix + '-msg');
          if (elMsg) {
            if (saldo >= tarif) {
              elMsg.innerHTML = '<span class="text-teal-700 font-semibold"><i class="fa fa-check-circle"></i> Saldo tabungan KK mencukupi untuk pembayaran tarif arisan.</span>';
            } else {
              elMsg.innerHTML = '<span class="text-rose-600 font-bold"><i class="fa fa-exclamation-triangle"></i> Saldo tabungan KK TIDAK mencukupi (Kurang Rp ' + formatRp(tarif - saldo) + ').</span>';
            }
          }
        } else {
          safeText('saldo-' + prefix + '-nominal', 'Belum Ada Rekening');
          safeText('saldo-' + prefix + '-msg', 'KK ' + namaKK + ' belum memiliki rekening tabungan warga.');
        }
      } catch(e){}
    })
    .getSaldoTabunganWarga(idKK);
}

// ── 5. Aksi Tetapkan Pemenang ────────────────────────────────────
function bukaModalTetapkanPemenang(idAA) {
  var item = _arisanState.pesertaList.find(function(p){ return p.id_aa === idAA; });
  if (!item) return;

  var now = new Date();
  safeVal('menang-modal-id-aa', item.id_aa);
  safeText('menang-modal-nama-kk', item.nama_kk);
  safeText('menang-modal-nama-arisan', item.nama_anggota);
  safeVal('menang-modal-tgl', now.getDate());
  safeVal('menang-modal-bulan', String(now.getMonth() + 1));
  safeVal('menang-modal-tahun', now.getFullYear());

  updatePreviewStatusPemenangModal();
  openModal('modal-tetapkan-pemenang');
}

function updatePreviewStatusPemenangModal() {
  var tgl = safeVal('menang-modal-tgl') || new Date().getDate();
  var bNum = Number(safeVal('menang-modal-bulan') || (new Date().getMonth() + 1));
  var thn = safeVal('menang-modal-tahun') || new Date().getFullYear();
  var namaBulan = _NAMA_BULAN_LIST[bNum] || 'November';

  var st = 'dapat arisan tanggal ' + tgl + ' bulan ' + namaBulan + ' tahun ' + thn;
  safeText('preview-status-pemenang-modal', st);
}

function konfirmasiTetapkanPemenangAction() {
  var idAA = safeVal('menang-modal-id-aa');
  var tgl = safeVal('menang-modal-tgl');
  var bln = safeVal('menang-modal-bulan');
  var thn = safeVal('menang-modal-tahun');

  if (!idAA) return;

  var btn = document.getElementById('btn-konfirmasi-tetapkan-pemenang');
  if (btn) btn.disabled = true;

  var payload = {
    id_aa   : idAA,
    tanggal : tgl,
    bulan   : bln,
    tahun   : thn
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) btn.disabled = false;
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-tetapkan-pemenang');
          loadDaftarPeserta();
          loadArisanInfo();
        }
      } catch(e){}
    })
    .tetapkanPemenangArisan(payload);
}

function batalkanPemenangAction(idAA, nama) {
  confirmDelete('Batalkan status pemenang untuk peserta "' + nama + '"? Status akan kembali menjadi belum mendapat arisan.', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            loadDaftarPeserta();
            loadArisanInfo();
          }
        } catch(e){}
      })
      .batalkanPemenangArisan(idAA);
  });
}

function hapusSlotPesertaAction(idAA, nama) {
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'arisan',
      tipeAksi: 'Hapus',
      idData: idAA,
      judulData: 'Slot Peserta Arisan: ' + nama,
      onDirectExecute: function() {
        confirmDelete('Hapus slot peserta arisan "' + nama + '"?', function() {
          google.script.run
            .withSuccessHandler(function(res) {
              try {
                var r = JSON.parse(res);
                showToast(r.message, r.success ? 'success' : 'error');
                if (r.success) {
                  loadDaftarPeserta();
                  loadArisanInfo();
                }
              } catch(e){}
            })
            .hapusSlotPeserta(idAA);
        });
      }
    });
    return;
  }

  confirmDelete('Hapus slot peserta arisan "' + nama + '"?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            loadDaftarPeserta();
            loadArisanInfo();
          }
        } catch(e){}
      })
      .hapusSlotPeserta(idAA);
  });
}

// ── 6. Undian & Roda Putar ───────────────────────────────────────
function loadKandidatUndian() {
  var periode = _arisanState.periodeAktif || '11-2026';

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var d = r.data || {};
          _arisanState.kandidatUndian = d.kandidat || [];
          _arisanState.semuaSudahBayar = !!d.semua_sudah_bayar;

          safeText('badge-kandidat-wheel', _arisanState.kandidatUndian.length + ' Peserta Belum Dapat');

          // Update Status Kelayakan Undian
          renderKelayakanUndian(d);

          // Update dropdown manual
          var sel = document.getElementById('form-undian-peserta');
          if (sel) {
            sel.innerHTML = '<option value="">-- Pilih Peserta Belum Menang --</option>' +
              _arisanState.kandidatUndian.map(function(k) {
                return '<option value="' + k.id_aa + '">' + k.nama_anggota + ' (KK: ' + k.nama_kk + ')</option>';
              }).join('');
          }

          drawWheel();
        }
      } catch(e){}
    })
    .getKandidatRodaPutar(periode);
}

function renderKelayakanUndian(d) {
  var box = document.getElementById('box-kelayakan-undian');
  var icon = document.getElementById('icon-kelayakan');
  var title = document.getElementById('title-kelayakan');
  var desc = document.getElementById('desc-kelayakan');
  var btnSpin = document.getElementById('btn-spin-wheel');

  if (!box || !title || !desc) return;

  if (d.total_peserta === 0) {
    box.className = 'p-4 rounded-2xl border mb-6 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gray-50 border-gray-200 text-gray-700';
    if (icon) icon.className = 'fa fa-info-circle';
    title.innerText = 'Belum Ada Peserta Terdaftar';
    desc.innerText = 'Daftarkan anggota arisan terlebih dahulu.';
    if (btnSpin) btnSpin.disabled = true;
  } else if (d.semua_sudah_bayar) {
    box.className = 'p-4 rounded-2xl border mb-6 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-emerald-50 border-emerald-200 text-emerald-900';
    if (icon) icon.className = 'fa fa-check-circle text-emerald-700';
    title.innerText = 'Syarat Terpenuhi: Seluruh Peserta Telah Membayar Arisan (' + d.total_peserta + ' Peserta)';
    desc.innerText = 'Arisan siap diundi untuk menentukan pemenang periode ' + d.periode + '.';
    if (btnSpin) btnSpin.disabled = (_arisanState.kandidatUndian.length === 0);
  } else {
    box.className = 'p-4 rounded-2xl border mb-6 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-rose-50 border-rose-200 text-rose-900';
    if (icon) icon.className = 'fa fa-ban text-rose-700';
    title.innerText = 'Arisan Belum Dapat Diundi (Masih Ada ' + d.belum_bayar_count + ' Peserta Belum Membayar)';
    desc.innerText = 'Sesuai ketentuan, arisan diundi setelah semua peserta membayar. Belum bayar: ' + (d.belum_bayar_names ? d.belum_bayar_names.join(', ') : '-');
    if (btnSpin) btnSpin.disabled = true;
  }
}

function drawWheel() {
  if (!_wheelState.ctx || !_wheelState.canvas) return;

  var ctx = _wheelState.ctx;
  var canvas = _wheelState.canvas;
  var items = _arisanState.kandidatUndian;
  var overlaySelesai = document.getElementById('wheel-selesai-overlay');
  var btnSpin = document.getElementById('btn-spin-wheel');

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (items.length === 0) {
    if (overlaySelesai) overlaySelesai.classList.remove('hidden');
    if (btnSpin) btnSpin.disabled = true;
    return;
  } else {
    if (overlaySelesai) overlaySelesai.classList.add('hidden');
    if (btnSpin && _arisanState.semuaSudahBayar) btnSpin.disabled = false;
  }

  var numItems = items.length;
  _wheelState.arc = (2 * Math.PI) / numItems;
  var outsideRadius = 170;
  var insideRadius = 38;
  var cx = canvas.width / 2;
  var cy = canvas.height / 2;

  ctx.save();
  ctx.translate(cx, cy);

  for (var i = 0; i < numItems; i++) {
    var angle = _wheelState.startAngle + i * _wheelState.arc;
    var color = _wheelState.colors[i % _wheelState.colors.length];

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, outsideRadius, angle, angle + _wheelState.arc, false);
    ctx.arc(0, 0, insideRadius, angle + _wheelState.arc, angle, true);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 3;
    ctx.font = 'bold ' + (numItems > 12 ? '10px' : '12px') + ' sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    var textAngle = angle + _wheelState.arc / 2;
    ctx.rotate(textAngle);
    var label = items[i].nama_anggota || '';
    if (label.length > 14) label = label.substring(0, 12) + '..';
    ctx.fillText(label, outsideRadius - 12, 0);
    ctx.restore();
  }

  // Poros Pusat
  ctx.beginPath();
  ctx.arc(0, 0, insideRadius, 0, 2 * Math.PI, false);
  ctx.fillStyle = '#0f766e';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowBlur = 0;
  ctx.fillText('ARISAN', 0, 0);

  ctx.restore();
}

function spinWheel() {
  if (!_arisanState.semuaSudahBayar) {
    showToast('Arisan belum dapat diundi karena belum semua peserta membayar arisan bulan ini.', 'warning');
    return;
  }
  if (_wheelState.isSpinning) return;
  if (!_arisanState.kandidatUndian || _arisanState.kandidatUndian.length === 0) {
    showToast('Semua peserta telah memenangkan arisan pada siklus ini.', 'info');
    return;
  }

  _wheelState.isSpinning = true;
  var btnSpin = document.getElementById('btn-spin-wheel');
  if (btnSpin) {
    btnSpin.disabled = true;
    btnSpin.innerHTML = '<i class="fa fa-spinner fa-spin mr-1.5"></i> BERPUTAR...';
  }

  _wheelState.spinAngleStart = Math.random() * 15 + 25;
  _wheelState.spinTime = 0;
  _wheelState.spinTimeTotal = Math.random() * 2000 + 4000;
  rotateWheel();
}

function rotateWheel() {
  _wheelState.spinTime += 30;
  if (_wheelState.spinTime >= _wheelState.spinTimeTotal) {
    stopRotateWheel();
    return;
  }

  var t = _wheelState.spinTime / _wheelState.spinTimeTotal;
  var easeOut = 1 - Math.pow(1 - t, 4);
  var currentSpeed = _wheelState.spinAngleStart * (1 - easeOut);
  _wheelState.startAngle += (currentSpeed * Math.PI / 180);

  drawWheel();
  _wheelState.spinTimeout = setTimeout(rotateWheel, 30);
}

function stopRotateWheel() {
  clearTimeout(_wheelState.spinTimeout);
  _wheelState.isSpinning = false;

  var btnSpin = document.getElementById('btn-spin-wheel');
  if (btnSpin) {
    btnSpin.disabled = false;
    btnSpin.innerHTML = '<i class="fa fa-play mr-1.5"></i> PUTAR RODA UNDIAN';
  }

  var degrees = (_wheelState.startAngle * 180 / Math.PI) + 90;
  var arcd = (_wheelState.arc * 180 / Math.PI);
  var index = Math.floor((360 - (degrees % 360)) / arcd) % _arisanState.kandidatUndian.length;
  if (index < 0) index += _arisanState.kandidatUndian.length;

  var winner = _arisanState.kandidatUndian[index];
  if (winner) {
    bukaModalTetapkanPemenang(winner.id_aa);
  }
}

function updatePreviewStatusManual() {
  var tgl = safeVal('form-undian-tgl') || new Date().getDate();
  var bNum = Number(safeVal('form-undian-bulan') || 11);
  var thn = safeVal('form-undian-tahun') || 2026;
  var namaBulan = _NAMA_BULAN_LIST[bNum] || 'November';
  safeText('preview-status-manual', 'dapat arisan tanggal ' + tgl + ' bulan ' + namaBulan + ' tahun ' + thn);
}

function simpanPemenangManualAction() {
  if (!_arisanState.semuaSudahBayar) {
    showToast('Arisan belum dapat diundi karena belum semua peserta membayar arisan bulan ini.', 'warning');
    return;
  }

  var idAA = safeVal('form-undian-peserta');
  var tgl = safeVal('form-undian-tgl');
  var bln = safeVal('form-undian-bulan');
  var thn = safeVal('form-undian-tahun');

  if (!idAA) { showToast('Pilih peserta pemenang terlebih dahulu', 'error'); return; }

  var btn = document.getElementById('btn-simpan-pemenang-manual');
  if (btn) btn.disabled = true;

  var payload = {
    id_aa   : idAA,
    tanggal : tgl,
    bulan   : bln,
    tahun   : thn
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) btn.disabled = false;
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          clearArisanCache();
          loadKandidatUndian();
          loadDaftarPeserta();
          loadArisanInfo();
        }
      } catch(e){}
    })
    .tetapkanPemenangArisan(payload);
}

function konfirmasiResetSiklus() {
  bukaModalMulaiPutaranBaru();
}

// ── 7. Laporan Tabungan & Kas RT ─────────────────────────────────
function loadLaporanArisan() {
  var bln = safeVal('filter-lap-bulan') || '11';
  var thn = safeVal('filter-lap-tahun') || '2026';
  var periode = bln + '-' + thn;

  var isTab = !document.getElementById('sublap-tabungan').classList.contains('hidden');
  if (isTab) {
    loadLaporanTabunganData(periode);
  } else {
    loadLaporanKasData(periode);
  }
}

function loadLaporanTabunganData(periode) {
  var tbody = document.getElementById('tbody-lap-tabungan');
  if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-gray-400 text-xs"><div class="spinner"></div></td></tr>';

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var d = r.data || {};
          safeText('lap-tab-count', (d.total_peserta || 0) + ' Peserta');
          safeText('lap-tab-total', formatRp(d.total_nominal || 0));

          var items = d.items || [];
          if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-8 text-gray-400 text-xs">Tidak ada pembayaran arisan lewat tabungan pada periode ' + periode + '.</td></tr>';
            return;
          }

          tbody.innerHTML = items.map(function(item) {
            return '<tr>' +
              '<td class="text-center font-bold text-gray-400">' + item.no + '</td>' +
              '<td class="font-bold text-gray-900">' + item.nama_kk + '</td>' +
              '<td class="font-bold text-teal-800">' + item.nama_arisan + '</td>' +
              '<td>' +
                '<span class="font-medium text-xs text-gray-700">' + item.nomor_kk + '</span>' +
                '<span class="text-[11px] text-gray-400 block font-mono">Rek: ' + item.id_rekening + '</span>' +
              '</td>' +
              '<td class="text-center text-xs text-gray-600">' + (item.tanggal ? formatTgl(item.tanggal) : '-') + '</td>' +
              '<td class="text-right font-bold text-teal-800">' + formatRp(item.nominal) + '</td>' +
              '<td class="text-xs text-gray-500">' + (item.keterangan || '-') + '</td>' +
            '</tr>';
          }).join('');
        }
      } catch(e){}
    })
    .getLaporanArisanTabungan(periode);
}

function loadLaporanKasData(periode) {
  var tbody = document.getElementById('tbody-lap-kas');
  if (tbody) tbody.innerHTML = '<tr><td colspan="9" class="text-center py-6 text-gray-400 text-xs"><div class="spinner"></div></td></tr>';

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var d = r.data || {};
          safeText('lap-kas-total', formatRp(d.total_talangan || 0));
          safeText('lap-kas-lunas', formatRp(d.total_dikembalikan || 0));
          safeText('lap-kas-sisa', formatRp(d.total_belum_dikembalikan || 0));

          var items = d.items || [];
          if (items.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-8 text-gray-400 text-xs">Tidak ada data talangan kas RT pada periode ' + periode + '.</td></tr>';
            return;
          }

          tbody.innerHTML = items.map(function(item) {
            var stBadge = item.is_dikembalikan
              ? '<span class="badge badge-green text-xs font-bold py-0.5 px-2">Sudah Dikembalikan</span>'
              : '<span class="badge badge-red text-xs font-bold py-0.5 px-2">Wajib Mengembalikan</span>';

            var aksiBtn = item.is_dikembalikan
              ? '<span class="text-emerald-700 text-xs font-bold"><i class="fa fa-check"></i> Selesai</span>'
              : '<button type="button" onclick="bukaModalKembalikanKas(\'' + item.id_setoran + '\', \'' + item.nama_kk + '\', \'' + item.nama_arisan + '\', \'' + item.periode + '\', ' + item.nominal + ')" class="btn btn-sm text-[11px] font-bold py-1 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer">' +
                  '<i class="fa fa-hand-holding-usd mr-1"></i> Kembalikan Kas' +
                '</button>';

            return '<tr>' +
              '<td class="text-center font-bold text-gray-400">' + item.no + '</td>' +
              '<td>' +
                '<div class="font-bold text-gray-900">' + item.nama_kk + '</div>' +
                '<div class="text-[11px] text-gray-400">No. KK: ' + item.nomor_kk + '</div>' +
              '</td>' +
              '<td class="font-bold text-teal-800">' + item.nama_arisan + '</td>' +
              '<td class="text-center font-bold text-gray-600 text-xs">' + item.periode + '</td>' +
              '<td class="text-center text-xs text-gray-600">' + (item.tanggal_pinjam ? formatTgl(item.tanggal_pinjam) : '-') + '</td>' +
              '<td class="text-right font-bold text-gray-800">' + formatRp(item.nominal) + '</td>' +
              '<td class="text-center">' + stBadge + '</td>' +
              '<td class="text-center text-xs text-gray-600">' + (item.tgl_pelunasan_kas !== '-' ? formatTgl(item.tgl_pelunasan_kas) : '-') + '</td>' +
              '<td class="text-center">' + aksiBtn + '</td>' +
            '</tr>';
          }).join('');
        }
      } catch(e){}
    })
    .getLaporanArisanTalanganKas(periode);
}

function bukaModalKembalikanKas(idSetoran, namaKK, namaArisan, periode, nominal) {
  safeVal('kembalikan-id-setoran', idSetoran);
  safeText('kembalikan-nama-kk', namaKK);
  safeText('kembalikan-nama-arisan', namaArisan);
  safeText('kembalikan-periode', periode);
  safeText('kembalikan-nominal', formatRp(nominal));
  openModal('modal-kembalikan-talangan-kas');
}

function simpanKembalikanKasAction() {
  var idSetoran = safeVal('kembalikan-id-setoran');
  if (!idSetoran) return;

  var btn = document.getElementById('btn-confirm-kembalikan-kas');
  if (btn) btn.disabled = true;

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) btn.disabled = false;
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-kembalikan-talangan-kas');
          loadLaporanArisan();
        }
      } catch(e){}
    })
    .kembalikanTalanganKas(idSetoran);
}

function cetakLaporanTabunganPDF() {
  var bln = safeVal('filter-lap-bulan') || '11';
  var thn = safeVal('filter-lap-tahun') || '2026';
  var periode = bln + '-' + thn;

  showToast('Menyiapkan Berita Acara Tabungan Arisan...', 'info');

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && r.data.html) {
          var printWin = window.open('', '_blank');
          if (printWin) {
            printWin.document.open();
            printWin.document.write(r.data.html);
            printWin.document.close();
            printWin.focus();
            setTimeout(function() { printWin.print(); }, 500);
          } else {
            showToast('Popup terblokir oleh peramban.', 'warning');
          }
        }
      } catch(e){}
    })
    .exportLaporanArisanTabunganPDF(periode);
}

function cetakLaporanKasPDF() {
  var bln = safeVal('filter-lap-bulan') || '11';
  var thn = safeVal('filter-lap-tahun') || '2026';
  var periode = bln + '-' + thn;

  showToast('Menyiapkan Rekapitulasi Talangan Kas RT Arisan...', 'info');

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && r.data.html) {
          var printWin = window.open('', '_blank');
          if (printWin) {
            printWin.document.open();
            printWin.document.write(r.data.html);
            printWin.document.close();
            printWin.focus();
            setTimeout(function() { printWin.print(); }, 500);
          } else {
            showToast('Popup terblokir oleh peramban.', 'warning');
          }
        }
      } catch(e){}
    })
    .exportLaporanArisanTalanganKasPDF(periode);
}

function exportDaftarPesertaArisanPDF() {
  var bln = safeVal('filter-bulan') || '11';
  var thn = safeVal('filter-tahun') || '2026';
  var periode = bln + '-' + thn;

  var btn = document.getElementById('btn-export-peserta-arisan-pdf');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...'; }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (!r.success) { showToast(r.message || 'Gagal membuat PDF', 'error'); return; }

        if (r.data && r.data.base64) {
          var a = document.createElement('a');
          a.href = r.data.base64;
          a.download = r.data.filename || ('Daftar_Peserta_Arisan_' + periode + '.pdf');
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }

        if (r.data && r.data.html) {
          var printWin = window.open('', '_blank');
          if (printWin) {
            printWin.document.open();
            printWin.document.write(r.data.html);
            printWin.document.close();
            printWin.focus();
            setTimeout(function() { printWin.print(); }, 500);
          }
        }

        showToast('Daftar peserta arisan PDF berhasil dibuat', 'success');
      } catch(e) {
        showToast('Gagal memproses file PDF', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast('Gagal membuat PDF: ' + (err.message || err), 'error');
    })
    .exportDaftarPesertaArisanPDF(periode);
}

// ── Utilitas ─────────────────────────────────────────────────────
function getRadioValue(name) {
  var radios = document.getElementsByName(name);
  for (var i = 0; i < radios.length; i++) {
    if (radios[i].checked) return radios[i].value;
  }
  return '';
}