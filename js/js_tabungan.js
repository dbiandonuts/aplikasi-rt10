// State Tabungan
var _dataRekeningAll = [];
var _listWargaAllMaster = [];
var _kategoriWargaCariTab = 'KK'; // 'KK', 'Anggota', 'Semua'
var _activeIdRekeningRiwayat = null;

function initTabunganPage() {
  var canManageTabungan = (typeof canUserManageModule === 'function') ? canUserManageModule('tabungan') : (currentUser && (currentUser.role === 'Super Admin' || currentUser.role === 'Ketua RT' || currentUser.role === 'Seksi Tabungan'));
  var btnBuka = document.getElementById('btn-buka-rekening');
  var btnTambah = document.getElementById('btn-tambah-tabungan');
  if (btnBuka) btnBuka.style.display = canManageTabungan ? '' : 'none';
  if (btnTambah) btnTambah.style.display = canManageTabungan ? '' : 'none';

  var curYear = new Date().getFullYear();
  initTahunOptions('riwayat-filter-tahun', curYear);

  safeVal('buka-tgl', todayInput());
  safeVal('tx-tanggal', todayInput());

  loadDaftarRekening();
  loadMasterWargaTabungan();
}

function initTahunOptions(elemId, curYear) {
  var sel = document.getElementById(elemId);
  if (!sel) return;
  var html = '';
  for (var y = curYear + 1; y >= curYear - 4; y--) {
    html += '<option value="' + y + '" ' + (y === curYear ? 'selected' : '') + '>' + y + '</option>';
  }
  sel.innerHTML = html;
}

// â”€â”€ 1. DAFTAR REKENING TABUNGAN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function clearTabunganCache() {
  try {
    sessionStorage.removeItem('RT_CACHE_TABUNGAN_REK');
    sessionStorage.removeItem('RT_CACHE_WARGA_TABUNGAN');
  } catch(e) {}
}

function loadDaftarRekening() {
  // SWR: Tampilkan data dari sessionStorage secara instan (0ms)
  var hasCache = false;
  try {
    var raw = sessionStorage.getItem('RT_CACHE_TABUNGAN_REK');
    if (raw) {
      var cached = JSON.parse(raw);
      if (Array.isArray(cached) && cached.length > 0) {
        _dataRekeningAll = cached;
        renderRekeningTable(_dataRekeningAll);
        updateSummaryCards(_dataRekeningAll);
        hasCache = true;
      }
    }
  } catch(e) {}

  if (!hasCache) {
    showTableLoading('tbody-rekening-tabungan', 5);
  }

  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    if (!hasCache) showTableEmpty('tbody-rekening-tabungan', 5, 'Lingkungan Google Script tidak tersedia');
    return;
  }

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          _dataRekeningAll = r.data || [];
          try { sessionStorage.setItem('RT_CACHE_TABUNGAN_REK', JSON.stringify(_dataRekeningAll)); } catch(e) {}
          renderRekeningTable(_dataRekeningAll);
          updateSummaryCards(_dataRekeningAll);
        } else {
          if (!hasCache) showTableEmpty('tbody-rekening-tabungan', 5, (r && r.message) ? r.message : 'Gagal memuat data rekening');
        }
      } catch(e) {
        if (!hasCache) showTableEmpty('tbody-rekening-tabungan', 5, 'Format data tidak sesuai');
      }
    })
    .withFailureHandler(function(err) {
      if (!hasCache) showTableEmpty('tbody-rekening-tabungan', 5, 'Koneksi error: ' + err.message);
    })
    .getAllRekeningTabungan();
}

function updateSummaryCards(list) {
  var totalRek = list.length;
  var totalSaldo = 0;
  var totalSetor = 0;
  var totalTarik = 0;

  list.forEach(function(r) {
    totalSaldo += Number(r.Saldo || 0);
    totalSetor += Number(r.Total_Setor || 0);
    totalTarik += Number(r.Total_Tarik || 0);
  });

  safeText('sum-tabungan-rekening', totalRek + ' Warga');
  safeText('sum-tabungan-saldo', formatRp(totalSaldo));
  safeText('sum-tabungan-setor', formatRp(totalSetor));
  safeText('sum-tabungan-tarik', formatRp(totalTarik));
  safeText('info-jumlah-rekening', 'Menampilkan ' + totalRek + ' rekening');
}

function renderRekeningTable(list) {
  var tbody = document.getElementById('tbody-rekening-tabungan');
  if (!tbody) return;

  if (!list || list.length === 0) {
    showTableEmpty('tbody-rekening-tabungan', 5, 'Belum ada warga yang memiliki rekening tabungan. Klik "Buka Rekening Tabungan" untuk mendaftar.');
    return;
  }

  var isAdmin = false;
  var isWarga = false;
  if (typeof currentUser !== 'undefined' && currentUser) {
    isAdmin = (currentUser.role === 'Super Admin' || currentUser.role === 'Admin');
    isWarga = (currentUser.role === 'Warga');
  }

  // Sembunyikan tombol Buka Rekening & Catat Transaksi untuk role Warga
  if (isWarga) {
    var elTambah = document.getElementById('btn-tambah-tabungan');
    if (elTambah) elTambah.style.display = 'none';
    var elBuka = document.getElementById('btn-buka-rekening-tabungan');
    if (elBuka) elBuka.style.display = 'none';
  }

  var html = '';
  list.forEach(function(item, idx) {
    var isKK = (item.Tipe_Warga === 'Kepala Keluarga');
    var badgeTipe = isKK
      ? '<span class="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full"><i class="fa fa-crown text-[9px]"></i> Kepala Keluarga</span>'
      : '<span class="inline-flex items-center gap-1 text-[10px] font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-full"><i class="fa fa-user text-[9px]"></i> Anggota Keluarga</span>';

    var saldo = Number(item.Saldo || 0);
    var countTx = Number(item.Jumlah_Transaksi || 0);

    var canManageTabungan = (typeof canUserManageModule === 'function') ? canUserManageModule('tabungan') : (currentUser && (currentUser.role === 'Super Admin' || currentUser.role === 'Ketua RT' || currentUser.role === 'Seksi Tabungan'));

    // Tombol Hapus: Hanya muncul bagi pengelola resmi tabungan jika belum ada transaksi & saldo 0
    var btnHapus = '';
    if (canManageTabungan) {
      if (countTx > 0 || saldo > 0) {
        btnHapus = '<button type="button" disabled class="btn btn-sm btn-secondary text-gray-300 border-gray-200 cursor-not-allowed text-xs p-1.5" title="Rekening tidak dapat dihapus: sudah terdapat ' + countTx + ' transaksi">' +
                   '  <i class="fa fa-trash"></i>' +
                   '</button>';
      } else {
        btnHapus = '<button type="button" onclick="konfirmasiHapusRekening(\'' + item.ID_Rekening + '\', \'' + esc(item.Nama_Warga) + '\')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800 border-red-200 text-xs p-1.5 cursor-pointer" title="Hapus Rekening Tabungan">' +
                   '  <i class="fa fa-trash"></i>' +
                   '</button>';
      }
    }

    var btnInputTx = '';
    if (canManageTabungan) {
      btnInputTx = '<button type="button" onclick="openInputTransaksiDirect(\'' + item.ID_Rekening + '\')" class="btn btn-sm btn-primary bg-teal-600 hover:bg-teal-700 text-white text-xs px-2.5 py-1 cursor-pointer flex items-center gap-1 shadow-xs" title="Input Transaksi Tabungan">' +
        '  <i class="fa fa-cash-register text-[10px]"></i> Input Transaksi' +
        '</button>';
    }

    html += '<tr class="hover:bg-gray-50 transition">' +
      '<td class="text-center font-mono text-gray-500 text-xs">' + (idx + 1) + '</td>' +
      '<td>' +
      '  <div class="font-bold text-gray-800 text-xs">' + esc(item.Nama_Warga) + '</div>' +
      '  <div class="mt-0.5">' + badgeTipe + '</div>' +
      '</td>' +
      '<td class="font-medium text-gray-700 text-xs">' + esc(item.No_Rumah || '-') + '</td>' +
      '<td class="text-right font-bold text-teal-800 text-sm whitespace-nowrap">' + formatRp(saldo) + '</td>' +
      '<td class="text-center whitespace-nowrap">' +
      '  <div class="flex items-center justify-center gap-1.5">' +
      btnInputTx +
      '    <button type="button" onclick="openRiwayatTransaksi(\'' + item.ID_Rekening + '\')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 border-blue-200 text-xs px-2.5 py-1 cursor-pointer flex items-center gap-1 shadow-xs" title="Lihat Riwayat Transaksi">' +
      '      <i class="fa fa-history text-[10px]"></i> Riwayat' +
      '    </button>' +
      (!isWarga ? btnHapus : '') +
      '  </div>' +
      '</td>' +
      '</tr>';
  });

  tbody.innerHTML = html;
}

function filterDaftarRekening() {
  var q = (safeVal('filter-tabungan-search') || '').toLowerCase().trim();
  var tipe = safeVal('filter-tabungan-tipe');

  var filtered = _dataRekeningAll.filter(function(item) {
    var matchQ = !q ||
      (item.Nama_Warga && item.Nama_Warga.toLowerCase().includes(q)) ||
      (item.No_Rumah && item.No_Rumah.toLowerCase().includes(q)) ||
      (item.ID_Rekening && item.ID_Rekening.toLowerCase().includes(q)) ||
      (item.Nomor_KK && item.Nomor_KK.toLowerCase().includes(q));

    var matchTipe = true;
    if (tipe === 'Kepala Keluarga') matchTipe = (item.Tipe_Warga === 'Kepala Keluarga');
    else if (tipe === 'Anggota Keluarga') matchTipe = (item.Tipe_Warga !== 'Kepala Keluarga');

    return matchQ && matchTipe;
  });

  renderRekeningTable(filtered);
}

// â”€â”€ 2. BUKA REKENING TABUNGAN & CARI WARGA â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function loadMasterWargaTabungan() {
  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            _listWargaAllMaster = r.data || [];
          }
        } catch(e) {}
      })
      .getWargaDanAnggotaList();
  }
}

function openModalBukaRekening() {
  safeVal('buka-nama-warga', '');
  safeVal('buka-id-warga', '');
  safeVal('buka-tipe-warga', '');
  safeVal('buka-id-kk', '');
  safeVal('buka-nomor-kk', '');
  safeVal('buka-no-rumah', '');
  safeVal('buka-tgl', todayInput());
  safeVal('buka-setoran-awal', '0');
  safeVal('buka-keterangan', '');

  var info = document.getElementById('buka-warga-info');
  if (info) { info.classList.add('hidden'); info.innerHTML = ''; }

  openModal('modal-buka-rekening');
}

function openModalCariWargaTabungan() {
  safeVal('cari-warga-tabungan-input', '');
  _kategoriWargaCariTab = 'KK'; // Prioritas KK pertama kali
  updateCariWargaTabUI();

  if (_listWargaAllMaster.length === 0) {
    loadMasterWargaTabungan();
  }

  filterCariWargaTabungan();
  openModal('modal-cari-warga-tabungan');
  setTimeout(function() {
    var inp = document.getElementById('cari-warga-tabungan-input');
    if (inp) inp.focus();
  }, 100);
}

function setPencarianWargaTab(kat) {
  _kategoriWargaCariTab = kat;
  updateCariWargaTabUI();
  filterCariWargaTabungan();
}

function updateCariWargaTabUI() {
  var tabKK = document.getElementById('tab-cari-kk');
  var tabAngg = document.getElementById('tab-cari-anggota');
  var tabSemua = document.getElementById('tab-cari-semua');

  [tabKK, tabAngg, tabSemua].forEach(function(el) {
    if (el) {
      el.classList.remove('bg-teal-600', 'text-white', 'shadow-sm');
      el.classList.add('bg-gray-100', 'text-gray-600');
    }
  });

  if (_kategoriWargaCariTab === 'KK' && tabKK) {
    tabKK.classList.add('bg-teal-600', 'text-white', 'shadow-sm');
    tabKK.classList.remove('bg-gray-100', 'text-gray-600');
  } else if (_kategoriWargaCariTab === 'Anggota' && tabAngg) {
    tabAngg.classList.add('bg-teal-600', 'text-white', 'shadow-sm');
    tabAngg.classList.remove('bg-gray-100', 'text-gray-600');
  } else if (tabSemua) {
    tabSemua.classList.add('bg-teal-600', 'text-white', 'shadow-sm');
    tabSemua.classList.remove('bg-gray-100', 'text-gray-600');
  }
}

function filterCariWargaTabungan() {
  var q = (safeVal('cari-warga-tabungan-input') || '').toLowerCase().trim();

  var filtered = _listWargaAllMaster.filter(function(w) {
    var matchKat = true;
    if (_kategoriWargaCariTab === 'KK') {
      matchKat = (w.tipe === 'Kepala Keluarga');
    } else if (_kategoriWargaCariTab === 'Anggota') {
      matchKat = (w.tipe !== 'Kepala Keluarga');
    }

    var matchQ = !q ||
      (w.nama && w.nama.toLowerCase().includes(q)) ||
      (w.nik && w.nik.toLowerCase().includes(q)) ||
      (w.nama_kk && w.nama_kk.toLowerCase().includes(q)) ||
      (w.no_rumah && w.no_rumah.toLowerCase().includes(q)) ||
      (w.alamat && w.alamat.toLowerCase().includes(q));

    return matchKat && matchQ;
  });

  // Urutkan prioritas: Kepala Keluarga di atas
  filtered.sort(function(a, b) {
    if (a.tipe === 'Kepala Keluarga' && b.tipe !== 'Kepala Keluarga') return -1;
    if (a.tipe !== 'Kepala Keluarga' && b.tipe === 'Kepala Keluarga') return 1;
    return String(a.nama).localeCompare(String(b.nama));
  });

  renderListCariWargaTabungan(filtered);
}

function renderListCariWargaTabungan(list) {
  var container = document.getElementById('list-cari-warga-tabungan-container');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="py-8 text-center text-gray-400 text-xs">Data warga tidak ditemukan</div>';
    return;
  }

  var html = '';
  list.forEach(function(w) {
    var isKK = (w.tipe === 'Kepala Keluarga');
    var badgeTipe = isKK
      ? '<span class="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full"><i class="fa fa-crown text-[9px]"></i> Kepala Keluarga</span>'
      : '<span class="inline-flex items-center gap-1 text-[10px] font-bold text-teal-800 bg-teal-100 px-2 py-0.5 rounded-full"><i class="fa fa-user text-[9px]"></i> ' + esc(w.tipe) + '</span>';

    // Cek apakah warga sudah punya rekening tabungan
    var sudahPunya = _dataRekeningAll.some(function(rek) {
      return (rek.ID_Warga && rek.ID_Warga === w.id) || (rek.Nama_Warga && rek.Nama_Warga.toLowerCase() === w.nama.toLowerCase());
    });

    var actionBtn = sudahPunya
      ? '<span class="text-[11px] font-semibold text-gray-400 bg-gray-100 px-2.5 py-1 rounded-lg border border-gray-200">Sudah Punya Rekening</span>'
      : '<button type="button" onclick="pilihWargaBukaRekening(\'' + esc(w.id) + '\')" class="btn btn-sm btn-primary bg-teal-600 hover:bg-teal-700 text-white text-xs px-3 py-1.5 cursor-pointer flex items-center gap-1 shadow-xs">' +
        '  <i class="fa fa-check"></i> Pilih' +
        '</button>';

    html += '<div class="py-3 px-2 flex items-center justify-between gap-3 hover:bg-teal-50/50 transition rounded-xl">' +
      '<div class="flex items-center gap-3 min-w-0 flex-1">' +
      '  <div class="w-8 h-8 rounded-full ' + (isKK ? 'bg-amber-100 text-amber-700' : 'bg-teal-100 text-teal-700') + ' flex items-center justify-center font-bold text-xs flex-shrink-0">' +
      '    <i class="fa ' + (isKK ? 'fa-crown' : 'fa-user') + '"></i>' +
      '  </div>' +
      '  <div class="min-w-0 flex-1">' +
      '    <div class="flex items-center gap-2 flex-wrap">' +
      '      <span class="font-bold text-gray-800 text-xs">' + esc(w.nama) + '</span> ' + badgeTipe +
      '    </div>' +
      '    <div class="text-[11px] text-gray-500 mt-0.5 flex flex-wrap gap-x-2">' +
      (w.no_rumah ? ('<span>Rumah: <strong>' + esc(w.no_rumah) + '</strong></span> &bull;') : '') +
      '      <span>KK: ' + esc(w.nama_kk || '-') + '</span> &bull;' +
      '      <span>' + esc(w.alamat || '-') + '</span>' +
      '    </div>' +
      '  </div>' +
      '</div>' +
      actionBtn +
      '</div>';
  });

  container.innerHTML = html;
}

function pilihWargaBukaRekening(idWarga) {
  var w = _listWargaAllMaster.find(function(x) { return x.id === idWarga; });
  if (w) {
    safeVal('buka-nama-warga', w.nama);
    safeVal('buka-id-warga', w.id);
    safeVal('buka-tipe-warga', w.tipe || 'Kepala Keluarga');
    safeVal('buka-id-kk', w.id_kk || '');
    safeVal('buka-nomor-kk', w.no_kk || w.id_kk || '');
    safeVal('buka-no-rumah', w.no_rumah || '-');

    var info = document.getElementById('buka-warga-info');
    if (info) {
      info.classList.remove('hidden');
      info.innerHTML = '<i class="fa fa-check-circle text-teal-600 mr-1"></i> Terpilih: <strong>' + esc(w.nama) + '</strong> (' + esc(w.tipe) + ') &bull; Rumah: ' + esc(w.no_rumah || '-') + ' &bull; KK: ' + esc(w.nama_kk || '-');
    }
  }
  closeModal('modal-cari-warga-tabungan');
}

function simpanBukaRekening() {
  var nama = safeVal('buka-nama-warga').trim();
  var idWarga = safeVal('buka-id-warga');
  var tipe = safeVal('buka-tipe-warga') || 'Kepala Keluarga';
  var idKK = safeVal('buka-id-kk');
  var noKK = safeVal('buka-nomor-kk');
  var noRumah = safeVal('buka-no-rumah');
  var tgl = safeVal('buka-tgl');
  var setoranAwal = Number(safeVal('buka-setoran-awal')) || 0;
  var ket = safeVal('buka-keterangan').trim();

  if (!nama) {
    return showToast('Silakan pilih nama warga pemilik rekening terlebih dahulu', 'warning');
  }

  var payload = {
    ID_Warga     : idWarga,
    Nama_Warga   : nama,
    Tipe_Warga   : tipe,
    ID_KK        : idKK,
    Nomor_KK     : noKK,
    No_Rumah     : noRumah,
    Tgl_Buka     : tgl ? formatTgl(tgl) : todayString(),
    Setoran_Awal : setoranAwal,
    Keterangan   : ket
  };

  var btn = document.getElementById('btn-save-buka-rek');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Membuka Rekening...'; }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Buka Rekening Sekarang'; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          clearTabunganCache();
          closeModal('modal-buka-rekening');
          loadDaftarRekening();
        }
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Buka Rekening Sekarang'; }
      showToast('Gagal: ' + err.message, 'error');
    })
    .bukaRekeningTabungan(payload);
}

function konfirmasiHapusRekening(idRekening, namaWarga) {
  var msg = 'Hapus rekening tabungan atas nama ' + namaWarga + ' (' + idRekening + ')?\n\nCatatan: Penghapusan hanya berhasil bila rekening belum memiliki riwayat transaksi apa pun.';
  if (confirm(msg)) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            clearTabunganCache();
            loadDaftarRekening();
          }
        } catch(e) {}
      })
      .withFailureHandler(function(err) {
        showToast('Gagal menghapus: ' + err.message, 'error');
      })
      .hapusRekeningTabungan(idRekening);
  }
}


// â”€â”€ 3. INPUT / CATAT TRANSAKSI TABUNGAN â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function openModalCatatTransaksiGeneral() {
  safeText('modal-tx-title', 'Catat Transaksi Tabungan');
  safeText('modal-tx-subtitle', 'Pilih warga pemilik rekening untuk mencatat setoran/penarikan');

  var secWarga = document.getElementById('tx-section-pilih-warga');
  if (secWarga) secWarga.classList.remove('hidden');

  safeVal('tx-id-rekening', '');
  safeVal('tx-id-warga', '');
  safeVal('tx-nomor-kk', '');
  safeVal('tx-nama-display', '');
  safeText('tx-lbl-saldo-sekarang', 'Rp 0');
  safeText('tx-lbl-rekening-no', '-');

  resetFormTxFields();
  openModal('modal-transaksi-tabungan');
}

function openInputTransaksiDirect(idRekening) {
  var rek = _dataRekeningAll.find(function(x) { return x.ID_Rekening === idRekening; });
  if (!rek) return showToast('Data rekening tidak ditemukan', 'error');

  safeText('modal-tx-title', 'Input Transaksi: ' + rek.Nama_Warga);
  safeText('modal-tx-subtitle', 'No. Rekening: ' + rek.ID_Rekening + ' &bull; Rumah: ' + (rek.No_Rumah || '-'));

  // Sembunyikan bagian cari warga karena baris tabel sudah menunjuk warga bersangkutan
  var secWarga = document.getElementById('tx-section-pilih-warga');
  if (secWarga) secWarga.classList.add('hidden');

  safeVal('tx-id-rekening', rek.ID_Rekening);
  safeVal('tx-id-warga', rek.ID_Warga || '');
  safeVal('tx-nomor-kk', rek.Nomor_KK || '');
  safeVal('tx-nama-display', rek.Nama_Warga);
  safeText('tx-lbl-saldo-sekarang', formatRp(rek.Saldo || 0));
  safeText('tx-lbl-rekening-no', rek.ID_Rekening);

  resetFormTxFields();
  openModal('modal-transaksi-tabungan');
}

function resetFormTxFields() {
  var radSetor = document.querySelector('input[name="tx_jenis"][value="Setor"]');
  if (radSetor) radSetor.checked = true;
  onTxJenisChanged();

  safeVal('tx-tanggal', todayInput());
  safeVal('tx-jumlah', '');
  safeVal('tx-petugas', (typeof currentUser !== 'undefined' && currentUser) ? currentUser.nama : '');
  safeVal('tx-keterangan', '');
}

function onTxJenisChanged() {
  var jenis = document.querySelector('input[name="tx_jenis"]:checked').value;
  var lblSetor = document.getElementById('label-tx-setor');
  var lblTarik = document.getElementById('label-tx-tarik');

  if (jenis === 'Setor') {
    if (lblSetor) { lblSetor.classList.add('border-emerald-500', 'bg-emerald-50/30'); lblSetor.classList.remove('border-gray-200'); }
    if (lblTarik) { lblTarik.classList.remove('border-rose-500', 'bg-rose-50/30'); lblTarik.classList.add('border-gray-200'); }
  } else {
    if (lblTarik) { lblTarik.classList.add('border-rose-500', 'bg-rose-50/30'); lblTarik.classList.remove('border-gray-200'); }
    if (lblSetor) { lblSetor.classList.remove('border-emerald-500', 'bg-emerald-50/30'); lblSetor.classList.add('border-gray-200'); }
  }
}

function openModalCariRekeningTx() {
  safeVal('cari-rekening-tx-input', '');
  filterCariRekeningTx();
  openModal('modal-cari-rekening-tx');
  setTimeout(function() {
    var inp = document.getElementById('cari-rekening-tx-input');
    if (inp) inp.focus();
  }, 100);
}

function filterCariRekeningTx() {
  var q = (safeVal('cari-rekening-tx-input') || '').toLowerCase().trim();
  var filtered = _dataRekeningAll.filter(function(rek) {
    return !q ||
      (rek.Nama_Warga && rek.Nama_Warga.toLowerCase().includes(q)) ||
      (rek.No_Rumah && rek.No_Rumah.toLowerCase().includes(q)) ||
      (rek.ID_Rekening && rek.ID_Rekening.toLowerCase().includes(q)) ||
      (rek.Nomor_KK && rek.Nomor_KK.toLowerCase().includes(q));
  });
  renderListCariRekeningTx(filtered);
}

function renderListCariRekeningTx(list) {
  var container = document.getElementById('list-cari-rekening-tx-container');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="py-8 text-center text-gray-400 text-xs">Rekening tabungan tidak ditemukan</div>';
    return;
  }

  var html = '';
  list.forEach(function(r) {
    var saldo = Number(r.Saldo || 0);
    html += '<div class="py-3 px-2 flex items-center justify-between gap-3 hover:bg-teal-50/50 transition rounded-xl">' +
      '<div>' +
      '  <div class="font-bold text-gray-800 text-xs">' + esc(r.Nama_Warga) + '</div>' +
      '  <div class="text-[11px] text-gray-500 mt-0.5">' +
      '    <span class="font-mono text-teal-700 font-semibold">' + esc(r.ID_Rekening) + '</span> &bull; ' +
      '    <span>Rumah: ' + esc(r.No_Rumah || '-') + '</span> &bull; ' +
      '    <span>Saldo: <strong class="text-teal-900">' + formatRp(saldo) + '</strong></span>' +
      '  </div>' +
      '</div>' +
      '<button type="button" onclick="pilihRekeningUntukTx(\'' + r.ID_Rekening + '\')" class="btn btn-sm btn-primary bg-teal-600 hover:bg-teal-700 text-white text-xs px-3 py-1.5 cursor-pointer flex items-center gap-1 shadow-xs">' +
      '  <i class="fa fa-check"></i> Pilih' +
      '</button>' +
      '</div>';
  });

  container.innerHTML = html;
}

function pilihRekeningUntukTx(idRekening) {
  var r = _dataRekeningAll.find(function(x) { return x.ID_Rekening === idRekening; });
  if (r) {
    safeVal('tx-id-rekening', r.ID_Rekening);
    safeVal('tx-id-warga', r.ID_Warga || '');
    safeVal('tx-nomor-kk', r.Nomor_KK || '');
    safeVal('tx-nama-display', r.Nama_Warga);
    safeText('tx-lbl-saldo-sekarang', formatRp(r.Saldo || 0));
    safeText('tx-lbl-rekening-no', r.ID_Rekening);
  }
  closeModal('modal-cari-rekening-tx');
}

function simpanTransaksiTabungan() {
  var idRekening = safeVal('tx-id-rekening');
  var namaWarga = safeVal('tx-nama-display').trim();
  var noKK = safeVal('tx-nomor-kk');
  var jenis = document.querySelector('input[name="tx_jenis"]:checked').value;
  var tgl = safeVal('tx-tanggal');
  var jml = Number(safeVal('tx-jumlah'));
  var petugas = safeVal('tx-petugas').trim();
  var ket = safeVal('tx-keterangan').trim();

  if (!idRekening) return showToast('Pilih rekening tabungan terlebih dahulu', 'warning');
  if (isNaN(jml) || jml <= 0) return showToast('Nominal transaksi harus lebih dari Rp 0', 'warning');

  var payload = {
    ID_Rekening : idRekening,
    Nama_Warga  : namaWarga,
    Nomor_KK    : noKK,
    Jenis       : jenis,
    Tanggal     : tgl ? formatTgl(tgl) : todayString(),
    Jumlah      : jml,
    Petugas     : petugas,
    Keterangan  : ket
  };

  var btn = document.getElementById('btn-save-tx');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Menyimpan...'; }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Transaksi'; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          clearTabunganCache();
          closeModal('modal-transaksi-tabungan');
          loadDaftarRekening();
          // Jika modal riwayat sedang terbuka, perbarui riwayatnya juga
          if (_activeIdRekeningRiwayat === idRekening) {
            loadRiwayatTransaksiAktif();
          }
        }
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Transaksi'; }
      showToast('Gagal: ' + err.message, 'error');
    })
    .addTransaksiTabungan(payload);
}


// â”€â”€ 4. RIWAYAT TRANSAKSI TABUNGAN WARGA (ASCENDING & FILTER) â”€
function openRiwayatTransaksi(idRekening) {
  _activeIdRekeningRiwayat = idRekening;

  var rek = _dataRekeningAll.find(function(x) { return x.ID_Rekening === idRekening; });
  if (rek) {
    var canViewRiwKK = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(rek.ID_KK, rek.Nomor_KK) : true;
    var displayRiwKK = (typeof maskIdentity === 'function') ? maskIdentity(rek.Nomor_KK, canViewRiwKK) : (rek.Nomor_KK || '-');
    safeText('riwayat-nama-warga', 'Buku Tabungan: ' + rek.Nama_Warga);
    safeText('riwayat-tipe-warga', rek.Tipe_Warga || 'Kepala Keluarga');
    safeText('riwayat-info-sub', 'No. Rekening: ' + rek.ID_Rekening + ' \u2022 Rumah: ' + (rek.No_Rumah || '-') + ' \u2022 KK: ' + displayRiwKK);
    safeText('riwayat-saldo-terkini', formatRp(rek.Saldo || 0));
  }

  // Set default bulan & tahun ke bulan ini
  var d = new Date();
  var curBln = d.getMonth() + 1;
  var curThn = d.getFullYear();

  safeVal('riwayat-filter-bulan', String(curBln));
  safeVal('riwayat-filter-tahun', String(curThn));

  setRentangTanggalBulan(curBln, curThn);
  loadRiwayatTransaksiAktif();
  openModal('modal-riwayat-tabungan');
}

function setRentangTanggalBulan(bulan, tahun) {
  var b = parseInt(bulan);
  var y = parseInt(tahun);

  var firstDay = new Date(y, b - 1, 1);
  var lastDay = new Date(y, b, 0);

  safeVal('riwayat-tgl-awal', dateToInputStr(firstDay));
  safeVal('riwayat-tgl-akhir', dateToInputStr(lastDay));
}

function onRiwayatBulanTahunChanged() {
  var b = safeVal('riwayat-filter-bulan');
  var y = safeVal('riwayat-filter-tahun');
  setRentangTanggalBulan(b, y);
  loadRiwayatTransaksiAktif();
}

function resetRiwayatFilterSemua() {
  safeVal('riwayat-tgl-awal', '');
  safeVal('riwayat-tgl-akhir', '');
  loadRiwayatTransaksiAktif();
}

function loadRiwayatTransaksiAktif() {
  if (!_activeIdRekeningRiwayat) return;

  var tbody = document.getElementById('tbody-riwayat-transaksi');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-8 text-gray-400"><div class="spinner inline-block mr-2"></div> Memuat riwayat transaksi...</td></tr>';
  }

  var filter = {
    bulan     : safeVal('riwayat-filter-bulan'),
    tahun     : safeVal('riwayat-filter-tahun'),
    startDate : formatInputDate(safeVal('riwayat-tgl-awal')),
    endDate   : formatInputDate(safeVal('riwayat-tgl-akhir'))
  };

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          renderRiwayatTransaksiTable(r.data);
        } else {
          if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-gray-400">' + (r.message || 'Gagal memuat riwayat') + '</td></tr>';
        }
      } catch(e) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-red-500">Kesalahan format data riwayat</td></tr>';
      }
    })
    .withFailureHandler(function(err) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-red-500">Error: ' + err.message + '</td></tr>';
    })
    .getRiwayatTransaksiRekening(_activeIdRekeningRiwayat, filter);
}

function renderRiwayatTransaksiTable(dataObj) {
  var tbody = document.getElementById('tbody-riwayat-transaksi');
  if (!tbody) return;

  var list = dataObj.transaksi || [];

  var saldoAwal = dataObj.saldo_awal_bulan || 0;
  var saldoAkhir = (dataObj.saldo_akhir_periode !== undefined) ? dataObj.saldo_akhir_periode : (dataObj.saldo_akhir || 0);

  safeText('riwayat-saldo-awal', formatRp(saldoAwal));
  safeText('riwayat-tot-setor', formatRp(dataObj.total_setor_periode || 0));
  safeText('riwayat-tot-tarik', formatRp(dataObj.total_tarik_periode || 0));
  safeText('riwayat-tot-saldo', formatRp(saldoAkhir));
  safeText('riwayat-saldo-terkini', formatRp(dataObj.saldo_akhir || 0));

  if (!list || list.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-8 text-gray-400">Tidak ada riwayat transaksi pada rentang periode ini</td></tr>';
    return;
  }

  var isAdmin = false;
  if (typeof currentUser !== 'undefined' && currentUser) {
    isAdmin = (currentUser.role === 'Super Admin' || currentUser.role === 'Ketua RT' || currentUser.role === 'Admin');
  }

  // Riwayat ditampilkan urut tanggal transaksi ascending (dari terlama ke terbaru)
  window._riwayatTransaksiList = list;
  var html = '';
  list.forEach(function(t, idx) {
    var isBatal = (t.Status === 'Dibatalkan');
    var isSetor = (t.Jenis === 'Setor');

    var nominalColor = isSetor ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold';
    var prefix = isSetor ? '+ ' : '- ';

    var ketStr = String(t.Keterangan || '').trim();
    var alasanBatalStr = String(t.Alasan_Batal || '').trim();
    var hasKet = (ketStr !== '' && ketStr !== '-') || (isBatal && alasanBatalStr !== '');
    var isFromOther = (ketStr.toLowerCase().indexOf('iuran') !== -1 || ketStr.toLowerCase().indexOf('arisan') !== -1 || ketStr.indexOf('IUR-') !== -1 || ketStr.indexOf('ARS-') !== -1);

    var trClass = isBatal ? 'class="bg-rose-50/20 text-gray-400 hover:bg-rose-50/30 transition-colors"' : 'class="hover:bg-gray-50 transition-colors"';
    var strikeClass = isBatal ? 'line-through text-gray-400' : '';

    var btnKet = '';
    if (hasKet) {
      btnKet = '<button type="button" onclick="lihatKeteranganTransaksiTabungan(' + idx + ')" class="btn btn-sm text-[11px] font-semibold px-2 py-1 text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg shadow-xs transition inline-flex items-center gap-1 cursor-pointer" title="Lihat Keterangan"><i class="fa fa-info-circle text-[10px]"></i> Ket.</button>';
    }

    var btnAksiTx = '';
    var canManageTabungan = (typeof canUserManageModule === 'function') ? canUserManageModule('tabungan') : (currentUser && (currentUser.role === 'Super Admin' || currentUser.role === 'Ketua RT' || currentUser.role === 'Seksi Tabungan'));
    if (isBatal) {
      btnAksiTx = '<span class="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded border border-rose-300" title="' + esc(t.Alasan_Batal || 'Transaksi telah dibatalkan') + '"><i class="fa fa-ban text-[8px]"></i> Dibatalkan</span>';
    } else if (isFromOther) {
      btnAksiTx = '<span class="inline-flex items-center gap-1 text-[10px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded border border-gray-300" title="Transaksi berasal dari modul lain (Iuran/Arisan). Transaksi hanya dapat dibatalkan dari menu asalnya."><i class="fa fa-lock text-[8px] text-gray-400"></i> Modul Lain</span>';
    } else if (canManageTabungan) {
      btnAksiTx = '<button type="button" onclick="konfirmasiBatalkanTabungan(\'' + (t.ID_Tabungan || t.id) + '\', \'' + t.Jenis + '\', ' + (t.Nominal || 0) + ')" class="btn btn-sm text-[11px] font-semibold px-2 py-1 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg shadow-xs transition inline-flex items-center gap-1 cursor-pointer" title="Batalkan transaksi tabungan ini"><i class="fa fa-ban text-[10px]"></i> Batalkan</button>';
    } else if (!btnKet) {
      btnAksiTx = '<span class="text-gray-300 font-mono text-xs">-</span>';
    }

    var aksiCombined = '<div class="inline-flex items-center justify-center gap-1">' + btnKet + btnAksiTx + '</div>';

    html += '<tr ' + trClass + '>' +
      '<td class="text-center font-mono text-gray-400 ' + strikeClass + '">' + (idx + 1) + '</td>' +
      '<td class="whitespace-nowrap text-gray-700 font-medium ' + strikeClass + '">' + (typeof formatTgl === 'function' ? formatTgl(t.Tanggal) : (t.Tanggal || '-')) + '</td>' +
      '<td class="text-right ' + (isBatal ? 'text-gray-400 line-through' : nominalColor) + ' whitespace-nowrap">' + prefix + formatRp(t.Nominal || 0) + '</td>' +
      '<td class="text-right font-bold ' + (isBatal ? 'text-gray-400 line-through' : 'text-teal-900') + ' whitespace-nowrap">' + formatRp(t.Saldo_Berjalan || 0) + '</td>' +
      '<td class="text-gray-500 truncate max-w-[120px] ' + strikeClass + '">' + esc(t.Petugas || '-') + '</td>' +
      '<td class="text-center whitespace-nowrap">' + aksiCombined + '</td>' +
      '</tr>';
  });

  tbody.innerHTML = html;
}

function lihatKeteranganTransaksiTabungan(idx) {
  var list = window._riwayatTransaksiList || [];
  var t = list[idx];
  if (!t) return;
  var elKet = document.getElementById('isi-keterangan-tabungan');
  var elBatal = document.getElementById('box-alasan-batal-tabungan');
  if (elKet) {
    elKet.textContent = (t.Keterangan && String(t.Keterangan).trim() !== '' && String(t.Keterangan).trim() !== '-')
      ? String(t.Keterangan)
      : 'Tidak ada keterangan tambahan.';
  }
  if (elBatal) {
    if (t.Status === 'Dibatalkan' && t.Alasan_Batal) {
      elBatal.textContent = 'Alasan Pembatalan: ' + t.Alasan_Batal;
      elBatal.classList.remove('hidden');
    } else {
      elBatal.textContent = '';
      elBatal.classList.add('hidden');
    }
  }
  openModal('modal-keterangan-tabungan');
}

function konfirmasiBatalkanTabungan(idTabungan, jenis, nominal) {
  var labelInfo = 'Transaksi ' + (jenis || 'Tabungan') + ' ' + formatRp(nominal || 0);

  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'tabungan',
      tipeAksi: 'Pembatalan',
      idData: idTabungan,
      judulData: 'Pembatalan ' + labelInfo,
      onDirectExecute: function() {
        var alasan = prompt('Alasan pembatalan ' + labelInfo + ':\n(Catatan: Transaksi tidak dihapus permanen, riwayat tetap tercatat dengan status [Dibatalkan] dan saldo tabungan warga otomatis dikembalikan)');
        if (alasan === null) return;
        alasan = (alasan || '').trim();
        if (!alasan) {
          showToast('Alasan pembatalan wajib diisi!', 'warning');
          return;
        }
        google.script.run
          .withSuccessHandler(function(res) {
            try {
              var r = (typeof res === 'string') ? JSON.parse(res) : res;
              showToast(r.message, r.success ? 'success' : 'error');
              if (r.success) {
                loadDaftarRekening();
                loadRiwayatTransaksiAktif();
              }
            } catch(e) {}
          })
          .withFailureHandler(function(err) {
            showToast('Gagal membatalkan transaksi: ' + err.message, 'error');
          })
          .batalkanTransaksiTabungan(idTabungan, alasan);
      },
      onSubmitted: function() {
        showToast('Permohonan pembatalan transaksi telah diajukan ke Ketua RT / Super Admin', 'info');
      }
    });
    return;
  }

  var alasan = prompt('Alasan pembatalan ' + labelInfo + ':\n(Catatan: Transaksi tidak dihapus permanen, status menjadi [Dibatalkan] dan saldo tabungan otomatis dikembalikan)');
  if (alasan === null) return;
  alasan = (alasan || '').trim();
  if (!alasan) {
    showToast('Alasan pembatalan wajib diisi!', 'warning');
    return;
  }
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          loadDaftarRekening();
          loadRiwayatTransaksiAktif();
        }
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      showToast('Gagal membatalkan transaksi: ' + err.message, 'error');
    })
    .batalkanTransaksiTabungan(idTabungan, alasan);
}

function hapusSatuTransaksi(idTabungan) {
  konfirmasiBatalkanTabungan(idTabungan, 'Tabungan', 0);
}

// â”€â”€ 5. EKSPOR PDF TABUNGAN WARGA â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function eksporDaftarRekeningPDF() {
  var btn = document.getElementById('btn-ekspor-rekening-pdf');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...';
  }

  var filter = {
    search : safeVal('filter-tabungan-search').trim(),
    tipe   : safeVal('filter-tabungan-tipe')
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (!r.success) { showToast(r.message, 'error'); return; }

        // Download otomatis file PDF
        if (r.data && r.data.base64) {
          var a = document.createElement('a');
          a.href = r.data.base64;
          a.download = r.data.filename || 'Rekap_Tabungan_Warga.pdf';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }

        // Tampilkan pratinjau modal
        var iframe = document.getElementById('iframe-pdf-rekening-tabungan');
        if (iframe && r.data.html) {
          iframe.srcdoc = r.data.html;
          openModal('modal-pdf-rekening-tabungan');
        }

        showToast('Rekapitulasi tabungan PDF berhasil dibuat', 'success');
      } catch(e) {
        showToast('Gagal memproses PDF', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast('Gagal membuat PDF: ' + err.message, 'error');
    })
    .exportDaftarRekeningPDF(filter);
}

function eksporRiwayatTransaksiPDF() {
  if (!_activeIdRekeningRiwayat) {
    return showToast('Pilih rekening tabungan terlebih dahulu', 'warning');
  }

  var btn = document.getElementById('btn-ekspor-riwayat-pdf');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...';
  }

  var filter = {
    bulan     : safeVal('riwayat-filter-bulan'),
    tahun     : safeVal('riwayat-filter-tahun'),
    startDate : formatInputDate(safeVal('riwayat-tgl-awal')),
    endDate   : formatInputDate(safeVal('riwayat-tgl-akhir'))
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (!r.success) { showToast(r.message, 'error'); return; }

        // Download otomatis file PDF
        if (r.data && r.data.base64) {
          var a = document.createElement('a');
          a.href = r.data.base64;
          a.download = r.data.filename || 'Riwayat_Tabungan.pdf';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }

        // Tampilkan pratinjau modal
        var iframe = document.getElementById('iframe-pdf-riwayat-tabungan');
        if (iframe && r.data.html) {
          iframe.srcdoc = r.data.html;
          openModal('modal-pdf-riwayat-tabungan');
        }

        showToast('Riwayat tabungan PDF berhasil dibuat', 'success');
      } catch(e) {
        showToast('Gagal memproses PDF', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast('Gagal membuat PDF: ' + err.message, 'error');
    })
    .exportRiwayatTransaksiPDF(_activeIdRekeningRiwayat, filter);
}

function cetakIframePDFTabungan(iframeId) {
  var iframe = document.getElementById(iframeId);
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }
}

// â”€â”€ UTILITY HELPERS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function formatInputDate(val) {
  if (!val) return '';
  if (typeof val === 'string' && val.match(/^\d{4}-\d{2}-\d{2}$/)) return val;
  try {
    var d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  } catch(e) { return String(val); }
}
function dateToInputStr(d) {
  var month = '' + (d.getMonth() + 1);
  var day = '' + d.getDate();
  var year = d.getFullYear();
  if (month.length < 2) month = '0' + month;
  if (day.length < 2) day = '0' + day;
  return [year, month, day].join('-');
}

function esc(s) {
  if (!s && s !== 0) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

window.initTabunganPage = initTabunganPage;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initTabunganPage);
} else {
  setTimeout(initTabunganPage, 50);
}