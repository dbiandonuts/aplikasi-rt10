// ── Universal Modal Helpers ─────────────────────────────────
window.openModal = window.openModal || function(id) {
  var el = document.getElementById(id);
  if (el) {
    el.classList.remove('hidden');
    el.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
};

window.closeModal = window.closeModal || function(id) {
  var el = document.getElementById(id);
  if (el) {
    el.classList.add('hidden');
    el.style.display = 'none';
    document.body.style.overflow = '';
  }
};

// ── State Variables ─────────────────────────────────────────
var _invBarangAll      = [];
var _invBarangFiltered = [];
var _invPembelianAll   = [];
var _invPeminjamanAll  = [];
var _invWargaAll       = [];
var _saldoKasGlobal    = { kasRT: 0, kasInventaris: 0 };

// ── 1. Tab Navigation ───────────────────────────────────────
function switchInvTab(tab) {
  ['barang','pembelian','peminjaman'].forEach(function(t) {
    var pnl = document.getElementById('inv-panel-' + t);
    var btn = document.getElementById('inv-tab-' + t);
    if (pnl) pnl.classList.add('hidden');
    if (btn) {
      btn.classList.remove('active', 'active-inv-tab');
    }
  });

  var activePnl = document.getElementById('inv-panel-' + tab);
  var activeBtn = document.getElementById('inv-tab-' + tab);
  if (activePnl) activePnl.classList.remove('hidden');
  if (activeBtn) {
    activeBtn.classList.add('active');
  }

  if (tab === 'barang')     loadInventaris();
  if (tab === 'pembelian')  loadPembelian();
  if (tab === 'peminjaman') loadPeminjaman();
}

function clearInventarisCache() {
  try {
    sessionStorage.removeItem('RT_CACHE_INVENTARIS_ALL');
  } catch(e) {}
}

// ── 2. Data Barang Inventaris (dengan SWR Instant Cache) ─────────────────────
function loadInventaris() {
  var hasCache = false;
  try {
    var raw = sessionStorage.getItem('RT_CACHE_INVENTARIS_ALL');
    if (raw) {
      var cached = JSON.parse(raw);
      if (Array.isArray(cached) && cached.length > 0) {
        _invBarangAll = cached;
        _invBarangFiltered = _invBarangAll.slice();
        renderBarangTable(_invBarangFiltered);
        updateInvSummary();
        hasCache = true;
      }
    }
  } catch(eCache) {}

  if (!hasCache) {
    if (typeof showTableLoading === 'function') {
      showTableLoading('table-inventaris', 5);
    } else {
      var tbody = document.getElementById('table-inventaris');
      if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="text-center py-8 text-gray-400"><div class="spinner inline-block mr-2"></div> Memuat inventaris...</td></tr>';
    }
  }

  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    if (!hasCache) renderBarangTable([]);
    return;
  }

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          _invBarangAll = r.data || [];
          try { sessionStorage.setItem('RT_CACHE_INVENTARIS_ALL', JSON.stringify(_invBarangAll)); } catch(e) {}
          _invBarangFiltered = _invBarangAll.slice();
          renderBarangTable(_invBarangFiltered);
          updateInvSummary();
        } else {
          if (!hasCache) showTableEmpty('table-inventaris', 5, (r && r.message) ? r.message : 'Gagal memuat inventaris');
        }
      } catch(e) {
        if (!hasCache) showTableEmpty('table-inventaris', 5, 'Format data inventaris galat: ' + e.message);
      }
    })
    .withFailureHandler(function(e) {
      if (!hasCache) {
        showToast(e.message, 'error');
        showTableEmpty('table-inventaris', 5, 'Gagal koneksi inventaris: ' + (e && e.message ? e.message : e));
      }
    })
    .getAllInventaris();
}

function updateInvSummary() {
  var totalBarang = _invBarangAll.length;
  var totalUnit = 0;
  var totalDipinjam = 0;
  var totalTersedia = 0;

  _invBarangAll.forEach(function(b) {
    totalUnit     += (Number(b.Jumlah) || 0);
    totalDipinjam += (Number(b.Dipinjam) || 0);
    totalTersedia += (Number(b.Tersedia) || 0);
  });

  safeText('inv-total-barang', totalBarang);
  safeText('inv-total-unit', totalUnit);
  safeText('inv-total-dipinjam', totalDipinjam);
  safeText('inv-total-tersedia', totalTersedia);
}

function applyFilterBarang() {
  var search = (document.getElementById('inv-search-nama') ? document.getElementById('inv-search-nama').value : '').toLowerCase().trim();
  var kat = document.getElementById('inv-filter-kategori') ? document.getElementById('inv-filter-kategori').value : '';
  var kon = document.getElementById('inv-filter-kondisi') ? document.getElementById('inv-filter-kondisi').value : '';

  _invBarangFiltered = _invBarangAll.filter(function(b) {
    var matchName = !search || ((b.Nama_Barang || '') + ' ' + (b.ID_Barang || '') + ' ' + (b.Lokasi || '') + ' ' + (b.Kategori || '')).toLowerCase().includes(search);
    var matchKat = !kat || b.Kategori === kat;
    var matchKon = !kon || b.Kondisi === kon;
    return matchName && matchKat && matchKon;
  });

  renderBarangTable(_invBarangFiltered);
}

function renderBarangTable(data) {
  var tbody = document.getElementById('table-inventaris');
  if (!tbody) return;
  if (!data || data.length === 0) {
    showTableEmpty('table-inventaris', 5, 'Belum ada data barang inventaris');
    return;
  }

  var canEdit   = typeof hasAccess === 'function' ? hasAccess('inventaris', 'edit') : true;
  var canDelete = typeof hasAccess === 'function' ? hasAccess('inventaris', 'delete') : true;

  var html = '';
  data.forEach(function(b) {
    var aksi = '';

    // Tombol Cek Status & Kondisi
    aksi += '<button onclick="bukaModalKondisiBarang(\'' + b.ID_Barang + '\')" class="btn btn-sm btn-secondary text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 mr-1.5 cursor-pointer text-xs" title="Lihat Status Ketersediaan & Kondisi">' +
            '<i class="fas fa-clipboard-check mr-1 text-teal-600"></i> Status' +
            '</button> ';

    if (canEdit) {
      aksi += '<button onclick="editBarang(\'' + b.ID_Barang + '\')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 mr-1.5 cursor-pointer" title="Edit Data"><i class="fas fa-edit"></i></button>';
    }
    if (canDelete) {
      aksi += '<button onclick="hapusBarang(\'' + b.ID_Barang + '\',\'' + esc(b.Nama_Barang) + '\')" class="btn btn-sm btn-secondary text-red-500 hover:text-red-700 cursor-pointer" title="Hapus Barang"><i class="fas fa-trash-alt"></i></button>';
    }

    html += '<tr class="hover:bg-gray-50">' +
      '<td class="px-3 py-2"><div class="font-semibold text-gray-800">' + esc(b.Nama_Barang) + '</div><div class="text-gray-500 font-mono text-[11px] mt-0.5">' + esc(b.ID_Barang) + '</div></td>' +
      '<td class="px-3 py-2 text-center font-bold text-gray-800 bg-blue-50/40">' + (b.Jumlah || 0) + '</td>' +
      '<td class="px-3 py-2 text-gray-600">' + esc(b.Satuan || 'unit') + '</td>' +
      '<td class="px-3 py-2 text-gray-600">' + esc(b.Lokasi || '-') + '</td>' +
      '<td class="px-3 py-2 text-center whitespace-nowrap">' + aksi + '</td>' +
      '</tr>';
  });

  tbody.innerHTML = html;
}

// ── Modal Detail Status Ketersediaan & Kondisi ──────────────
function bukaModalKondisiBarang(idBarang) {
  var b = _invBarangAll.find(function(x) { return x.ID_Barang === idBarang; });
  if (!b) return showToast('Data barang tidak ditemukan', 'error');

  safeText('detail-barang-nama', b.Nama_Barang);
  safeText('detail-barang-kode', b.ID_Barang + ' • Kategori: ' + (b.Kategori || '-'));
  safeText('detail-total-unit', (b.Jumlah || 0) + ' ' + (b.Satuan || 'unit'));
  safeText('detail-kategori-lokasi', (b.Kategori || '-') + ' / ' + (b.Lokasi || 'Gudang RT'));

  safeText('detail-jml-baik', (b.Jumlah_Baik || 0) + ' ' + (b.Satuan || 'unit'));
  safeText('detail-jml-rusak', (b.Jumlah_Rusak || 0) + ' ' + (b.Satuan || 'unit'));
  safeText('detail-jml-dipinjam', (b.Dipinjam || 0) + ' ' + (b.Satuan || 'unit'));
  safeText('detail-jml-tersedia', (b.Tersedia || 0) + ' ' + (b.Satuan || 'unit'));

  var container = document.getElementById('detail-peminjam-container');
  if (container) {
    var listPjm = b.daftar_peminjam_aktif || [];
    if (listPjm.length === 0) {
      container.innerHTML = '<div class="p-3 text-center text-gray-400 bg-gray-50 rounded-lg">Saat ini tidak ada warga yang meminjam barang ini.</div>';
    } else {
      var htmlP = '';
      listPjm.forEach(function(p) {
        htmlP += '<div class="p-2.5 rounded-lg border border-orange-200 bg-orange-50/50 flex items-center justify-between text-xs">' +
          '<div>' +
          '  <strong class="text-gray-800">' + esc(p.peminjam) + '</strong> (' + esc(p.tipe_peminjam || 'Warga RT') + ')' +
          '  <div class="text-[11px] text-gray-500">Tgl Pinjam: ' + (p.tgl_pinjam || '-') + ' &bull; Rencana Kembali: ' + (p.tgl_kembali_rencana || '-') + '</div>' +
          '</div>' +
          '<span class="font-bold text-orange-700 bg-orange-100 px-2 py-0.5 rounded-full text-xs">' + p.jumlah + ' unit</span>' +
          '</div>';
      });
      container.innerHTML = htmlP;
    }
  }

  openModal('modal-detail-kondisi-barang');
}

// ── CRUD Barang Manual ──────────────────────────────────────
function hitungTotalUnitManual() {
  var baik = Number(safeVal('barang-jumlah-baik')) || 0;
  var rusak = Number(safeVal('barang-jumlah-rusak')) || 0;
  var total = baik + rusak;
  var satuan = safeVal('barang-satuan').trim() || 'unit';
  safeText('barang-total-unit-display', total + ' ' + satuan);
}

function onLokasiBarangChanged(target) {
  var sel = safeVal(target + '-lokasi-select');
  var secWarga = document.getElementById('section-lokasi-warga-' + target);
  if (sel === 'Rumah Warga') {
    if (secWarga) secWarga.classList.remove('hidden');
  } else {
    if (secWarga) secWarga.classList.add('hidden');
    safeVal(target + '-lokasi-warga-nama', '');
    safeVal(target + '-lokasi-warga-id-kk', '');
    var info = document.getElementById(target + '-lokasi-warga-info');
    if (info) { info.classList.add('hidden'); info.textContent = ''; }
  }
}

function openModalTambahBarang() {
  safeText('modal-barang-title', 'Tambah Barang Manual');
  safeVal('barang-id', '');
  safeVal('barang-nama', '');
  safeVal('barang-kategori', 'Peralatan');
  safeVal('barang-satuan', 'unit');
  safeVal('barang-jumlah-baik', '0');
  safeVal('barang-jumlah-rusak', '0');
  safeVal('barang-lokasi-select', '');
  onLokasiBarangChanged('barang');
  safeVal('barang-tgl-beli', todayInputDate());
  safeVal('barang-harga', '');
  safeVal('barang-keterangan', '');
  hitungTotalUnitManual();
  openModal('modal-barang');
}

function editBarang(id) {
  var b = _invBarangAll.find(function(x) { return x.ID_Barang === id; });
  if (!b) return showToast('Data barang tidak ditemukan', 'error');

  safeText('modal-barang-title', 'Edit Barang: ' + (b.Nama_Barang || id));
  safeVal('barang-id', b.ID_Barang);
  safeVal('barang-nama', b.Nama_Barang || '');
  safeVal('barang-kategori', b.Kategori || 'Peralatan');
  safeVal('barang-satuan', b.Satuan || 'unit');
  safeVal('barang-jumlah-baik', b.Jumlah_Baik || 0);
  safeVal('barang-jumlah-rusak', b.Jumlah_Rusak || 0);

  var lok = b.Lokasi || '';
  if (lok.indexOf('Rumah Warga') !== -1) {
    safeVal('barang-lokasi-select', 'Rumah Warga');
    onLokasiBarangChanged('barang');
    // Ekstrak nama KK di dalam kurung atau setelah tanda strip jika ada
    var matchKK = lok.match(/\(([^)]+)\)/);
    var namaKK = matchKK ? matchKK[1] : lok.replace('Rumah Warga', '').replace('-', '').trim();
    safeVal('barang-lokasi-warga-nama', namaKK);
  } else if (lok === 'Gudang RT') {
    safeVal('barang-lokasi-select', 'Gudang RT');
    onLokasiBarangChanged('barang');
  } else {
    safeVal('barang-lokasi-select', lok ? 'Gudang RT' : '');
    onLokasiBarangChanged('barang');
  }

  safeVal('barang-tgl-beli', tglToInputDate(b.Tgl_Beli));
  safeVal('barang-harga', b.Harga_Beli || '');
  safeVal('barang-keterangan', b.Keterangan || '');
  hitungTotalUnitManual();
  openModal('modal-barang');
}

function saveBarang() {
  var id = safeVal('barang-id');
  var nama = safeVal('barang-nama').trim();
  var kat = safeVal('barang-kategori');
  var sat = safeVal('barang-satuan').trim();
  var jBaik = Number(safeVal('barang-jumlah-baik')) || 0;
  var jRusak = Number(safeVal('barang-jumlah-rusak')) || 0;
  var total = jBaik + jRusak;

  if (!nama) return showToast('Nama barang wajib diisi', 'warning');
  if (!kat)  return showToast('Kategori wajib dipilih', 'warning');
  if (!sat)  return showToast('Satuan wajib diisi', 'warning');
  if (total <= 0) return showToast('Jumlah unit barang minimal 1', 'warning');

  var locSelect = safeVal('barang-lokasi-select');
  if (!locSelect) {
    return showToast('Wajib memilih lokasi penyimpanan inventaris terlebih dahulu', 'warning');
  }

  var finalLokasi = locSelect;
  if (locSelect === 'Rumah Warga') {
    var namaWargaKK = safeVal('barang-lokasi-warga-nama').trim();
    if (!namaWargaKK) {
      return showToast('Silakan pilih nama warga (Kepala Keluarga) untuk lokasi penyimpanan Rumah Warga', 'warning');
    }
    finalLokasi = 'Rumah Warga (' + namaWargaKK + ')';
  }

  var payload = {
    Nama_Barang  : nama,
    Kategori     : kat,
    Satuan       : sat,
    Jumlah_Baik  : jBaik,
    Jumlah_Rusak : jRusak,
    Lokasi       : finalLokasi,
    Tgl_Beli     : formatInputDate(safeVal('barang-tgl-beli')),
    Harga_Beli   : Number(safeVal('barang-harga')) || 0,
    Keterangan   : safeVal('barang-keterangan').trim()
  };

  if (id) {
    if (typeof handleActionWithApproval === 'function') {
      handleActionWithApproval({
        modul: 'inventaris',
        tipeAksi: 'Edit',
        idData: id,
        judulData: 'Barang: ' + payload.Nama_Barang,
        dataBaru: payload,
        onDirectExecute: function() {
          var btn = document.getElementById('btn-save-barang');
          if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan...'; }
          google.script.run.withSuccessHandler(onSaved).withFailureHandler(onError).updateInventaris(id, payload);
        },
        onSubmitted: function() {
          closeModal('modal-barang');
        }
      });
      return;
    }
  }

  var btn = document.getElementById('btn-save-barang');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan...'; }

  var runner = id
    ? google.script.run.withSuccessHandler(onSaved).withFailureHandler(onError).updateInventaris(id, payload)
    : google.script.run.withSuccessHandler(onSaved).withFailureHandler(onError).addInventaris(payload);

  function onSaved(res) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Simpan Barang'; }
    try {
      var r = (typeof res === 'string') ? JSON.parse(res) : res;
      showToast(r.message, r.success ? 'success' : 'error');
      if (r.success) {
        clearInventarisCache();
        closeModal('modal-barang');
        loadInventaris();
      }
    } catch(e) {}
  }

  function onError(err) {
    if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Simpan Barang'; }
    showToast(err.message, 'error');
  }
}

function hapusBarang(id, nama) {
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'inventaris',
      tipeAksi: 'Hapus',
      idData: id,
      judulData: 'Barang: ' + nama,
      onDirectExecute: function() {
        var msg = 'Hapus barang "' + nama + '"? Pastikan tidak ada peminjaman aktif.';
        if (typeof confirmDelete === 'function') {
          confirmDelete(msg, function() { executeHapusBarang(id); });
        } else if (confirm(msg)) {
          executeHapusBarang(id);
        }
      }
    });
    return;
  }

  var msg = 'Hapus barang "' + nama + '"? Pastikan tidak ada peminjaman aktif.';
  if (typeof confirmDelete === 'function') {
    confirmDelete(msg, function() { executeHapusBarang(id); });
  } else if (confirm(msg)) {
    executeHapusBarang(id);
  }
}

function executeHapusBarang(id) {
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          clearInventarisCache();
          loadInventaris();
        }
      } catch(e) {}
    })
    .withFailureHandler(function(err) { showToast(err.message, 'error'); })
    .deleteInventaris(id);
}


// ── 3. Pembelian Inventaris ─────────────────────────────────
function loadPembelian() {
  if (typeof showTableLoading === 'function') {
    showTableLoading('table-pembelian', 8);
  }

  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    renderPembelianTable([]);
    return;
  }

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          _invPembelianAll = r.data || [];
          renderPembelianTable(_invPembelianAll);
        } else {
          showTableEmpty('table-pembelian', 8, (r && r.message) ? r.message : 'Gagal memuat pembelian');
        }
      } catch(e) {
        showTableEmpty('table-pembelian', 8, 'Terjadi kesalahan format data: ' + e.message);
      }
    })
    .withFailureHandler(function(e) {
      showToast(e.message, 'error');
      showTableEmpty('table-pembelian', 8, 'Gagal koneksi pembelian: ' + (e && e.message ? e.message : e));
    })
    .getAllPembelian();
}

function applyFilterPembelian() {
  var q = (safeVal('pbl-filter-search') || '').toLowerCase();
  var sumber = safeVal('pbl-filter-sumber');
  var posting = safeVal('pbl-filter-posting');

  var filtered = _invPembelianAll.filter(function(p) {
    var matchQ = !q || ((p.Nama_Barang || '') + ' ' + (p.Keterangan || '')).toLowerCase().includes(q);
    var matchSumber = !sumber || (p.Sumber_Dana === sumber);
    var matchPosting = !posting || (p.Status_Posting === posting);
    return matchQ && matchSumber && matchPosting;
  });

  renderPembelianTable(filtered);
}

function renderPembelianTable(data) {
  var tbody = document.getElementById('table-pembelian');
  if (!tbody) return;
  if (!data || data.length === 0) {
    showTableEmpty('table-pembelian', 8, 'Belum ada data transaksi pembelian inventaris');
    return;
  }

  var canEdit = typeof hasAccess === 'function' ? hasAccess('pembelian', 'edit') : true;

  var html = '';
  data.forEach(function(p) {
    var statusBadge = '';
    var aksi = '';

    if (p.Status_Posting === 'Diposting') {
      statusBadge = '<span class="badge bg-green-100 text-green-700 font-semibold"><i class="fas fa-check-circle mr-1"></i>Diposting</span>';
      aksi = '<span class="text-xs text-emerald-600 font-medium">Sudah Masuk Kas</span>';
    } else if (p.Status_Posting === 'Belum Diposting') {
      statusBadge = '<span class="badge bg-yellow-100 text-yellow-800 font-semibold"><i class="fas fa-clock mr-1"></i>Belum Diposting</span>';
      if (canEdit && (p.Sumber_Dana === 'Kas RT' || p.Sumber_Dana === 'Kas Inventaris')) {
        aksi = '<button onclick="postingPembelianKas(\'' + p.ID_Pembelian + '\')" class="btn btn-sm btn-primary bg-teal-600 hover:bg-teal-700 cursor-pointer text-xs flex items-center gap-1 mx-auto" title="Posting otomatis mengurangi kas">' +
               '<i class="fas fa-paper-plane text-[10px]"></i> Posting Kas' +
               '</button>';
      } else {
        aksi = '<span class="text-gray-400 text-xs">-</span>';
      }
    } else {
      statusBadge = '<span class="badge bg-gray-100 text-gray-600">Non-Kas</span>';
      aksi = '<span class="text-gray-400 text-xs">Tanpa Kas</span>';
    }

    html += '<tr class="hover:bg-gray-50">' +
      '<td class="px-3 py-2 text-gray-600 whitespace-nowrap">' + (typeof formatTgl === 'function' ? formatTgl(p.Tanggal) : (p.Tanggal || '-')) + '</td>' +
      '<td class="px-3 py-2 font-semibold text-gray-800">' + esc(p.Nama_Barang) + '</td>' +
      '<td class="px-3 py-2 text-center font-bold text-gray-800">' + (p.Jumlah || 0) + '</td>' +
      '<td class="px-3 py-2 text-right font-bold text-teal-700">' + (typeof formatRp === 'function' ? formatRp(p.Total) : ('Rp ' + Number(p.Total||0).toLocaleString('id-ID'))) + '</td>' +
      '<td class="px-3 py-2 text-gray-700 font-medium">' + esc(p.Sumber_Dana || '-') + '</td>' +
      '<td class="px-3 py-2 text-center whitespace-nowrap">' + statusBadge + '</td>' +
      '<td class="px-3 py-2 text-gray-500 text-xs truncate max-w-xs">' + esc(p.Keterangan || '-') + '</td>' +
      '<td class="px-3 py-2 text-center whitespace-nowrap">' + aksi + '</td>' +
      '</tr>';
  });

  tbody.innerHTML = html;
}

function openModalTambahPembelian() {
  var radAda = document.querySelector('input[name="pbl_mode_barang"][value="Ada"]');
  if (radAda) radAda.checked = true;
  togglePblModeBarang();

  safeVal('pbl-id-barang', '');
  safeVal('pbl-nama-display', '');
  safeVal('pbl-nama-baru', '');
  safeVal('pbl-kategori-baru', 'Peralatan');
  safeVal('pbl-satuan-baru', 'unit');
  safeVal('pbl-lokasi-select', '');
  onLokasiBarangChanged('pbl');
  safeVal('pbl-jumlah', '1');
  safeVal('pbl-total-biaya', '');
  safeVal('pbl-tanggal', todayInputDate());
  safeVal('pbl-sumber-dana', '');
  safeVal('pbl-keterangan', '');

  var checkPosting = document.getElementById('pbl-posting-langsung');
  if (checkPosting) checkPosting.checked = true;

  var infoStok = document.getElementById('pbl-info-stok-lama');
  if (infoStok) { infoStok.classList.add('hidden'); infoStok.textContent = ''; }

  loadSaldoKasForPembelian();
  onSumberDanaChanged();
  openModal('modal-pembelian');
}

function togglePblModeBarang() {
  var mode = document.querySelector('input[name="pbl_mode_barang"]:checked').value;
  var secAda = document.getElementById('pbl-section-ada');
  var secBaru = document.getElementById('pbl-section-baru');

  if (mode === 'Baru') {
    if (secAda) secAda.classList.add('hidden');
    if (secBaru) secBaru.classList.remove('hidden');
  } else {
    if (secAda) secAda.classList.remove('hidden');
    if (secBaru) secBaru.classList.add('hidden');
  }
}

function onTotalBiayaPblChanged() {
  var total = Number(safeVal('pbl-total-biaya')) || 0;
  checkSaldoCukup(total);
}

function loadSaldoKasForPembelian() {
  safeText('info-saldo-kas-inv', 'Memuat...');
  safeText('info-saldo-kas-rt', 'Memuat...');

  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            _saldoKasGlobal = r.data || { kasRT: 0, kasInventaris: 0 };
            safeText('info-saldo-kas-inv', typeof formatRp === 'function' ? formatRp(_saldoKasGlobal.kasInventaris) : ('Rp ' + _saldoKasGlobal.kasInventaris.toLocaleString('id-ID')));
            safeText('info-saldo-kas-rt', typeof formatRp === 'function' ? formatRp(_saldoKasGlobal.kasRT) : ('Rp ' + _saldoKasGlobal.kasRT.toLocaleString('id-ID')));
            onTotalBiayaPblChanged();
          }
        } catch(e) {}
      })
      .getSaldoKasInventarisDanRT();
  }
}

function onSumberDanaChanged() {
  var sumber = safeVal('pbl-sumber-dana');
  var boxCheck = document.getElementById('pbl-container-posting-check');
  if (sumber === 'Cash / Swadaya' || !sumber) {
    if (boxCheck) boxCheck.classList.add('hidden');
  } else {
    if (boxCheck) boxCheck.classList.remove('hidden');
  }
  onTotalBiayaPblChanged();
}

function checkSaldoCukup(total) {
  var sumber = safeVal('pbl-sumber-dana');
  var warnEl = document.getElementById('pbl-saldo-warning');
  if (!warnEl) return;

  warnEl.classList.add('hidden');
  warnEl.textContent = '';

  if (total <= 0) return;

  if (sumber === 'Kas Inventaris' && total > _saldoKasGlobal.kasInventaris) {
    warnEl.classList.remove('hidden');
    warnEl.innerHTML = '<i class="fas fa-exclamation-triangle mr-1"></i> Perhatian: Total pembelian melebihi saldo Kas Inventaris saat ini (' + (typeof formatRp === 'function' ? formatRp(_saldoKasGlobal.kasInventaris) : 'Rp ' + _saldoKasGlobal.kasInventaris) + ')';
  } else if (sumber === 'Kas RT' && total > _saldoKasGlobal.kasRT) {
    warnEl.classList.remove('hidden');
    warnEl.innerHTML = '<i class="fas fa-exclamation-triangle mr-1"></i> Perhatian: Total pembelian melebihi saldo Kas RT saat ini (' + (typeof formatRp === 'function' ? formatRp(_saldoKasGlobal.kasRT) : 'Rp ' + _saldoKasGlobal.kasRT) + ')';
  }
}

function savePembelian() {
  var mode = document.querySelector('input[name="pbl_mode_barang"]:checked').value;
  var idBarang = safeVal('pbl-id-barang');
  var namaBarang = '';
  var kategori = 'Peralatan';
  var satuan = 'unit';
  var lokasiBaru = '';

  if (mode === 'Baru') {
    namaBarang = safeVal('pbl-nama-baru').trim();
    kategori = safeVal('pbl-kategori-baru');
    satuan = safeVal('pbl-satuan-baru').trim() || 'unit';
    if (!namaBarang) return showToast('Nama barang baru wajib diisi', 'warning');

    var locSelect = safeVal('pbl-lokasi-select');
    if (!locSelect) return showToast('Wajib memilih lokasi penyimpanan inventaris untuk barang baru', 'warning');
    lokasiBaru = locSelect;
    if (locSelect === 'Rumah Warga') {
      var namaWargaKK = safeVal('pbl-lokasi-warga-nama').trim();
      if (!namaWargaKK) return showToast('Silakan pilih nama warga (Kepala Keluarga) untuk lokasi penyimpanan Rumah Warga', 'warning');
      lokasiBaru = 'Rumah Warga (' + namaWargaKK + ')';
    }
  } else {
    namaBarang = safeVal('pbl-nama-display').trim();
    if (!idBarang || !namaBarang) return showToast('Silakan pilih barang inventaris yang sudah ada', 'warning');
    var b = _invBarangAll.find(function(x) { return x.ID_Barang === idBarang; });
    if (b) {
      kategori = b.Kategori || 'Peralatan';
      satuan = b.Satuan || 'unit';
    }
  }

  var sumber = safeVal('pbl-sumber-dana');
  if (!sumber) return showToast('Wajib memilih Sumber Dana Pembelian Inventaris terlebih dahulu', 'warning');

  var jml = Number(safeVal('pbl-jumlah'));
  if (!jml || jml <= 0) return showToast('Jumlah unit pembelian minimal 1', 'warning');

  var totalBiaya = Number(safeVal('pbl-total-biaya'));
  if (isNaN(totalBiaya) || totalBiaya <= 0) return showToast('Total harga pembelian wajib diisi (lebih dari Rp 0)', 'warning');

  var tgl = formatInputDate(safeVal('pbl-tanggal'));
  var postingLangsung = document.getElementById('pbl-posting-langsung') ? document.getElementById('pbl-posting-langsung').checked : false;

  var payload = {
    Mode_Barang      : mode,
    ID_Barang        : idBarang,
    Nama_Barang      : namaBarang,
    Kategori         : kategori,
    Satuan           : satuan,
    Jumlah           : jml,
    Total            : totalBiaya,
    Harga_Satuan     : (totalBiaya / jml),
    Lokasi           : (mode === 'Baru' ? lokasiBaru : undefined),
    Tanggal          : tgl,
    Sumber_Dana      : sumber,
    Posting_Langsung : postingLangsung,
    Keterangan       : safeVal('pbl-keterangan').trim()
  };

  var btn = document.getElementById('btn-save-pembelian');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan...'; }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Simpan Pembelian'; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-pembelian');
          loadPembelian();
          loadInventaris();
        }
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Simpan Pembelian'; }
      showToast(err.message, 'error');
    })
    .addPembelian(payload);
}

function postingPembelianKas(idPembelian) {
  var msg = 'Posting transaksi pembelian ini ke buku Kas RT sekarang?';
  if (confirm(msg)) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) loadPembelian();
        } catch(e) {}
      })
      .withFailureHandler(function(err) { showToast(err.message, 'error'); })
      .postingPembelianKeKas(idPembelian);
  }
}


// ── 4. Peminjaman Inventaris ────────────────────────────────
function loadPeminjaman() {
  if (typeof showTableLoading === 'function') {
    showTableLoading('table-peminjaman', 10);
  }

  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    renderPeminjamanTable([]);
    return;
  }

  var filter = {
    status : safeVal('pjm-filter-status'),
    bulan  : safeVal('pjm-filter-bulan'),
    tahun  : safeVal('pjm-filter-tahun')
  };

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          _invPeminjamanAll = r.data || [];
          applyFilterPeminjaman();
          updateInvSummary();
        } else {
          showTableEmpty('table-peminjaman', 10, (r && r.message) ? r.message : 'Gagal memuat peminjaman');
        }
      } catch(e) {
        showTableEmpty('table-peminjaman', 10, 'Format data peminjaman galat: ' + e.message);
      }
    })
    .withFailureHandler(function(e) {
      showToast(e.message, 'error');
      showTableEmpty('table-peminjaman', 10, 'Gagal koneksi peminjaman: ' + (e && e.message ? e.message : e));
    })
    .getAllPeminjaman(filter);
}

function applyFilterPeminjaman() {
  var st = safeVal('pjm-filter-status');
  var bln = safeVal('pjm-filter-bulan');
  var thn = safeVal('pjm-filter-tahun');
  var q = (safeVal('pjm-filter-search') || '').toLowerCase().trim();

  var filtered = _invPeminjamanAll.filter(function(p) {
    var matchSt = (st === 'Semua') || (p.Status === st);

    var matchBln = true;
    if (bln !== 'Semua' && p.Tgl_Pinjam) {
      var parts = String(p.Tgl_Pinjam).split('/');
      var mm = (parts.length === 3) ? parts[1] : String(new Date(p.Tgl_Pinjam).getMonth() + 1);
      matchBln = (String(mm).padStart(2,'0') === bln);
    }

    var matchThn = true;
    if (thn !== 'Semua' && p.Tgl_Pinjam) {
      var parts2 = String(p.Tgl_Pinjam).split('/');
      var yyyy = (parts2.length === 3) ? parts2[2] : String(new Date(p.Tgl_Pinjam).getFullYear());
      matchThn = (String(yyyy) === thn);
    }

    var matchQ = !q || ((p.Peminjam || '') + ' ' + (p.Nama_Barang || '') + ' ' + (p.Alamat || '')).toLowerCase().includes(q);

    return matchSt && matchBln && matchThn && matchQ;
  });

  renderPeminjamanTable(filtered);
}

function renderPeminjamanTable(data) {
  var tbody = document.getElementById('table-peminjaman');
  if (!tbody) return;
  if (!data || data.length === 0) {
    showTableEmpty('table-peminjaman', 10, 'Belum ada data peminjaman barang');
    return;
  }

  var canEdit = typeof hasAccess === 'function' ? hasAccess('peminjaman', 'edit') : true;

  var html = '';
  data.forEach(function(p) {
    var overdue = p.overdue;
    var rowClass = overdue ? 'bg-red-50/70 hover:bg-red-50' : 'hover:bg-gray-50';

    var statusBadge = p.Status === 'Dipinjam'
      ? '<span class="badge bg-orange-100 text-orange-800 font-semibold">Dipinjam' + (overdue ? ' ⚠️ Lewat Jadwal' : '') + '</span>'
      : '<span class="badge bg-green-100 text-green-800 font-semibold">Kembali</span>';

    var bayarKasVal = Number(p.Bayar_Kas) || 0;
    var bayarKasDisplay = bayarKasVal > 0
      ? '<span class="font-semibold text-emerald-700">' + (typeof formatRp === 'function' ? formatRp(bayarKasVal) : ('Rp ' + bayarKasVal.toLocaleString('id-ID'))) + '</span>'
      : '<span class="text-gray-300">-</span>';

    var tipeBadge = p.Tipe_Peminjam === 'Warga RT'
      ? '<span class="badge bg-teal-50 text-teal-700 border border-teal-200">Warga RT</span>'
      : '<span class="badge bg-purple-50 text-purple-700 border border-purple-200">Luar RT</span>';

    var aksi = p.Status === 'Dipinjam' && canEdit
      ? '<button onclick="openModalKembalikan(\'' + p.ID_Pinjam + '\',\'' + esc(p.Nama_Barang) + '\',\'' + esc(p.Peminjam) + '\',' + (p.Jumlah||1) + ')" class="btn btn-sm btn-primary bg-emerald-600 hover:bg-emerald-700 cursor-pointer text-xs flex items-center gap-1 mx-auto">' +
        '<i class="fas fa-check-circle"></i> Kembalikan' +
        '</button>'
      : '<span class="text-gray-300 text-xs">Selesai</span>';

    var alamatDisplay = (p.Tipe_Peminjam === 'Warga RT')
      ? (p.No_Rumah_Warga || p.Alamat || '-')
      : (p.Alamat || '-');

    html += '<tr class="' + rowClass + '">' +
      '<td class="px-3 py-2 font-semibold text-gray-800">' + esc(p.Nama_Barang) + '</td>' +
      '<td class="px-3 py-2 font-medium text-gray-800">' + esc(p.Peminjam) + '</td>' +
      '<td class="px-3 py-2 text-gray-600">' + tipeBadge + '<div class="text-[11px] text-gray-500 mt-0.5">' + esc(alamatDisplay) + '</div></td>' +
      '<td class="px-3 py-2 text-center font-bold text-gray-800">' + (p.Jumlah || 0) + '</td>' +
      '<td class="px-3 py-2 text-gray-600 whitespace-nowrap">' + (typeof formatTgl === 'function' ? formatTgl(p.Tgl_Pinjam) : (p.Tgl_Pinjam || '-')) + '</td>' +
      '<td class="px-3 py-2 ' + (overdue ? 'text-red-600 font-bold' : 'text-gray-600') + ' whitespace-nowrap">' + (typeof formatTgl === 'function' ? formatTgl(p.Tgl_Kembali_Rencana) : (p.Tgl_Kembali_Rencana || '-')) + '</td>' +
      '<td class="px-3 py-2 text-gray-600 whitespace-nowrap">' + (p.Tgl_Kembali_Actual ? (typeof formatTgl === 'function' ? formatTgl(p.Tgl_Kembali_Actual) : p.Tgl_Kembali_Actual) : '—') + '</td>' +
      '<td class="px-3 py-2 text-right whitespace-nowrap">' + bayarKasDisplay + '</td>' +
      '<td class="px-3 py-2 text-center whitespace-nowrap">' + statusBadge + '</td>' +
      '<td class="px-3 py-2 text-center whitespace-nowrap">' + aksi + '</td>' +
      '</tr>';
  });

  tbody.innerHTML = html;
}

function openModalTambahPeminjaman() {
  safeVal('pjm-id-barang', '');
  safeVal('pjm-nama-barang-display', '');
  safeVal('pjm-jumlah', '1');
  safeVal('pjm-peminjam', '');
  safeVal('pjm-id-kk', '');
  safeVal('pjm-alamat', '');
  safeVal('pjm-telp', '');
  safeVal('pjm-tgl-pinjam', todayInputDate());
  safeVal('pjm-tgl-rencana', '');
  safeVal('pjm-keterangan', '');

  var radWarga = document.querySelector('input[name="pjm_tipe_peminjam"][value="Warga RT"]');
  if (radWarga) radWarga.checked = true;
  togglePjmTipePeminjam();

  var boxStok = document.getElementById('pjm-stok-box');
  if (boxStok) boxStok.classList.add('hidden');

  var infoW = document.getElementById('pjm-warga-info');
  if (infoW) { infoW.classList.add('hidden'); infoW.textContent = ''; }

  openModal('modal-peminjaman');
}

function validasiMaksimalPinjam() {
  var idBarang = safeVal('pjm-id-barang');
  var b = _invBarangAll.find(function(x) { return x.ID_Barang === idBarang; });
  var jml = Number(safeVal('pjm-jumlah')) || 0;
  var warnEl = document.getElementById('pjm-jumlah-warning');
  var btnSave = document.getElementById('btn-save-peminjaman');

  if (!warnEl) return true;

  if (b) {
    var tersedia = Number(b.Tersedia) || 0;
    if (jml > tersedia) {
      warnEl.classList.remove('hidden');
      warnEl.innerHTML = '<i class="fas fa-exclamation-circle mr-1"></i> Jumlah pinjam melebihi stok yang tersedia (Maksimal: ' + tersedia + ' ' + (b.Satuan||'unit') + ')';
      if (btnSave) btnSave.disabled = true;
      return false;
    }
  }

  warnEl.classList.add('hidden');
  warnEl.textContent = '';
  if (btnSave) btnSave.disabled = false;
  return true;
}

function togglePjmTipePeminjam() {
  var tipe = document.querySelector('input[name="pjm_tipe_peminjam"]:checked').value;
  var btnCari = document.getElementById('btn-cari-warga-pjm');
  var inpPeminjam = document.getElementById('pjm-peminjam');

  // Mengosongkan nama, alamat, no telp, dan info warga secara otomatis saat ganti tipe
  safeVal('pjm-peminjam', '');
  safeVal('pjm-id-kk', '');
  safeVal('pjm-alamat', '');
  safeVal('pjm-telp', '');
  var infoW = document.getElementById('pjm-warga-info');
  if (infoW) { infoW.classList.add('hidden'); infoW.textContent = ''; }

  if (tipe === 'Warga RT') {
    if (btnCari) btnCari.classList.remove('hidden');
    if (inpPeminjam) inpPeminjam.placeholder = 'Ketik nama atau klik Cari Warga RT...';
  } else {
    if (btnCari) btnCari.classList.add('hidden');
    if (inpPeminjam) inpPeminjam.placeholder = 'Ketik nama lengkap peminjam luar RT...';
  }
}

function savePeminjaman() {
  var idBarang = safeVal('pjm-id-barang');
  var namaBarangDisplay = safeVal('pjm-nama-barang-display');
  var peminjam = safeVal('pjm-peminjam').trim();
  var jml = Number(safeVal('pjm-jumlah'));
  var tglPinjam = formatInputDate(safeVal('pjm-tgl-pinjam'));
  var tglKembali = formatInputDate(safeVal('pjm-tgl-rencana'));

  if (!idBarang) return showToast('Pilih barang inventaris yang dipinjam via tombol Cari Barang', 'warning');
  if (!peminjam) return showToast('Nama peminjam wajib diisi', 'warning');
  if (!jml || jml <= 0) return showToast('Jumlah unit minimal 1', 'warning');
  if (!tglPinjam) return showToast('Tanggal pinjam wajib diisi', 'warning');
  if (!tglKembali) return showToast('Rencana tanggal kembali wajib diisi', 'warning');

  if (!validasiMaksimalPinjam()) {
    return showToast('Jumlah pinjam melebihi stok tersedia', 'error');
  }

  var tipe = document.querySelector('input[name="pjm_tipe_peminjam"]:checked').value;
  var b = _invBarangAll.find(function(x) { return x.ID_Barang === idBarang; });

  var payload = {
    ID_Barang           : idBarang,
    Nama_Barang         : b ? b.Nama_Barang : namaBarangDisplay,
    Tipe_Peminjam       : tipe,
    Peminjam            : peminjam,
    ID_KK               : safeVal('pjm-id-kk'),
    Alamat              : safeVal('pjm-alamat').trim(),
    No_Telp             : safeVal('pjm-telp').trim(),
    Jumlah              : jml,
    Tgl_Pinjam          : tglPinjam,
    Tgl_Kembali_Rencana : tglKembali,
    Keterangan          : safeVal('pjm-keterangan').trim()
  };

  var btn = document.getElementById('btn-save-peminjaman');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Menyimpan...'; }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Simpan Peminjaman'; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-peminjaman');
          loadPeminjaman();
          loadInventaris();
        }
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-save"></i> Simpan Peminjaman'; }
      showToast(err.message, 'error');
    })
    .addPeminjaman(payload);
}

function openModalKembalikan(idPinjam, namaBarang, peminjam, jumlah) {
  safeVal('kembali-id-pinjam', idPinjam);
  safeText('kembali-nama-barang', namaBarang);
  safeText('kembali-peminjam', peminjam);
  safeText('kembali-jumlah-label', jumlah + ' unit');
  safeVal('kembali-tgl', todayInputDate());
  safeVal('kembali-kondisi', 'Baik');
  safeVal('kembali-bayar-kas', '0');
  safeVal('kembali-keterangan', '');
  openModal('modal-kembalikan');
}

function prosesKembalikan() {
  var id = safeVal('kembali-id-pinjam');
  var tgl = formatInputDate(safeVal('kembali-tgl'));
  var bayarKas = Number(safeVal('kembali-bayar-kas')) || 0;

  var payload = {
    Tgl_Kembali : tgl,
    Kondisi     : safeVal('kembali-kondisi'),
    Bayar_Kas   : bayarKas,
    Keterangan  : safeVal('kembali-keterangan').trim()
  };

  var btn = document.getElementById('btn-proses-kembali');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Memproses...'; }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check-circle"></i> Konfirmasi Pengembalian'; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-kembalikan');
          loadPeminjaman();
          loadInventaris();
        }
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-check-circle"></i> Konfirmasi Pengembalian'; }
      showToast(err.message, 'error');
    })
    .kembalikanBarang(id, payload);
}


// ── 5. Pop-up Modal Cari Barang & Cari Warga ─────────────────

// 5A. Cari Barang untuk Pembelian
function openModalCariBarangPbl() {
  safeVal('cari-barang-pbl-input', '');
  renderListCariBarangPbl(_invBarangAll);
  openModal('modal-cari-barang-pbl');
  setTimeout(function() {
    var inp = document.getElementById('cari-barang-pbl-input');
    if (inp) inp.focus();
  }, 100);
}

function filterCariBarangPbl() {
  var q = (safeVal('cari-barang-pbl-input') || '').toLowerCase().trim();
  var filtered = _invBarangAll.filter(function(b) {
    return !q || ((b.Nama_Barang || '') + ' ' + (b.ID_Barang || '') + ' ' + (b.Kategori || '')).toLowerCase().includes(q);
  });
  renderListCariBarangPbl(filtered);
}

function renderListCariBarangPbl(list) {
  var container = document.getElementById('list-cari-barang-pbl-container');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="py-8 text-center text-gray-400">Barang inventaris tidak ditemukan</div>';
    return;
  }

  var html = '';
  list.forEach(function(b) {
    html += '<div class="py-3 px-2 flex items-center justify-between gap-3 hover:bg-gray-50 rounded-lg transition">' +
      '<div>' +
      '  <div class="font-bold text-gray-800 text-xs">' + esc(b.Nama_Barang) + '</div>' +
      '  <div class="text-[11px] text-gray-500 mt-0.5">' +
      '    <span class="font-mono text-gray-600">' + esc(b.ID_Barang) + '</span> &bull; ' +
      '    <span>' + esc(b.Kategori) + '</span> &bull; ' +
      '    <span>Total Unit: <strong>' + (b.Jumlah || 0) + ' ' + esc(b.Satuan || 'unit') + '</strong></span>' +
      '  </div>' +
      '</div>' +
      '<button type="button" onclick="pilihBarangUntukPembelian(\'' + b.ID_Barang + '\')" class="btn btn-sm btn-primary bg-teal-600 hover:bg-teal-700 text-xs cursor-pointer flex-shrink-0">' +
      '  <i class="fas fa-check"></i> Pilih' +
      '</button>' +
      '</div>';
  });

  container.innerHTML = html;
}

function pilihBarangUntukPembelian(idBarang) {
  try {
    var b = _invBarangAll.find(function(x) { return x.ID_Barang === idBarang; });
    if (b) {
      safeVal('pbl-id-barang', b.ID_Barang);
      safeVal('pbl-nama-display', b.Nama_Barang);
      safeVal('pbl-harga-satuan', b.Harga_Beli || '');

      var info = document.getElementById('pbl-info-stok-lama');
      if (info) {
        info.classList.remove('hidden');
        info.innerHTML = '<i class="fas fa-check-circle mr-1"></i> Terpilih: <strong>' + esc(b.Nama_Barang) + '</strong> &bull; Total Stok Saat Ini: ' + (b.Jumlah || 0) + ' ' + esc(b.Satuan || 'unit');
      }
      if (typeof onTotalBiayaPblChanged === 'function') {
        onTotalBiayaPblChanged();
      }
    }
  } catch(ePbl) {
    console.error('Error saat memilih barang pembelian:', ePbl);
  } finally {
    closeModal('modal-cari-barang-pbl');
  }
}
window.pilihBarangUntukPembelian = pilihBarangUntukPembelian;

// 5B. Cari Barang untuk Peminjaman
function openModalCariBarangPjm() {
  safeVal('cari-barang-pjm-input', '');
  renderListCariBarangPjm(_invBarangAll);
  openModal('modal-cari-barang-pjm');
  setTimeout(function() {
    var inp = document.getElementById('cari-barang-pjm-input');
    if (inp) inp.focus();
  }, 100);
}

function filterCariBarangPjm() {
  var q = (safeVal('cari-barang-pjm-input') || '').toLowerCase().trim();
  var filtered = _invBarangAll.filter(function(b) {
    return !q || ((b.Nama_Barang || '') + ' ' + (b.ID_Barang || '') + ' ' + (b.Kategori || '')).toLowerCase().includes(q);
  });
  renderListCariBarangPjm(filtered);
}

function renderListCariBarangPjm(list) {
  var container = document.getElementById('list-cari-barang-pjm-container');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="py-8 text-center text-gray-400">Barang inventaris tidak ditemukan</div>';
    return;
  }

  var html = '';
  list.forEach(function(b) {
    var tersedia = Number(b.Tersedia) || 0;
    var btnAction = '';

    if (tersedia > 0) {
      btnAction = '<button type="button" onclick="pilihBarangUntukPeminjaman(\'' + b.ID_Barang + '\')" class="btn btn-sm btn-primary bg-teal-600 hover:bg-teal-700 text-xs cursor-pointer flex-shrink-0">' +
        '  <i class="fas fa-check"></i> Pilih' +
        '</button>';
    } else {
      btnAction = '<span class="px-2.5 py-1 text-[11px] font-bold text-red-600 bg-red-50 rounded-lg border border-red-200">Stok Habis</span>';
    }

    html += '<div class="py-3 px-2 flex items-center justify-between gap-3 hover:bg-gray-50 rounded-lg transition">' +
      '<div>' +
      '  <div class="font-bold text-gray-800 text-xs">' + esc(b.Nama_Barang) + '</div>' +
      '  <div class="text-[11px] text-gray-500 mt-0.5">' +
      '    <span class="font-mono text-gray-600">' + esc(b.ID_Barang) + '</span> &bull; ' +
      '    <span>' + esc(b.Kategori) + '</span> &bull; ' +
      '    <span>Siap Tersedia: <strong class="text-emerald-700">' + tersedia + ' ' + esc(b.Satuan || 'unit') + '</strong></span> ' +
      '    <span class="text-gray-400">(Kondisi Baik: ' + (b.Jumlah_Baik || 0) + ', Dipinjam: ' + (b.Dipinjam || 0) + ')</span>' +
      '  </div>' +
      '</div>' +
      btnAction +
      '</div>';
  });

  container.innerHTML = html;
}

function pilihBarangUntukPeminjaman(idBarang) {
  var b = _invBarangAll.find(function(x) { return x.ID_Barang === idBarang; });
  if (b) {
    safeVal('pjm-id-barang', b.ID_Barang);
    safeVal('pjm-nama-barang-display', b.Nama_Barang);

    var tersedia = Number(b.Tersedia) || 0;
    var boxStok = document.getElementById('pjm-stok-box');
    var labelStok = document.getElementById('pjm-stok-tersedia-label');
    var inputJml = document.getElementById('pjm-jumlah');

    if (boxStok) boxStok.classList.remove('hidden');
    if (labelStok) labelStok.textContent = tersedia + ' ' + (b.Satuan || 'unit') + ' (dari ' + (b.Jumlah_Baik || 0) + ' kondisi baik)';

    if (inputJml) {
      inputJml.max = String(tersedia);
      if (Number(inputJml.value) > tersedia || Number(inputJml.value) <= 0) {
        inputJml.value = (tersedia > 0) ? '1' : '0';
      }
    }
    validasiMaksimalPinjam();
  }
  closeModal('modal-cari-barang-pjm');
}

// 5C. Cari Warga RT untuk Peminjaman
function openModalCariWargaPjm() {
  safeVal('cari-warga-pjm-input', '');
  if (_invWargaAll.length === 0) {
    loadWargaListForPeminjaman();
  } else {
    renderListCariWargaPjm(_invWargaAll);
  }
  openModal('modal-cari-warga-pjm');
  setTimeout(function() {
    var inp = document.getElementById('cari-warga-pjm-input');
    if (inp) inp.focus();
  }, 100);
}

function loadWargaListForPeminjaman() {
  var container = document.getElementById('list-cari-warga-pjm-container');
  if (container) container.innerHTML = '<div class="py-8 text-center text-gray-400"><div class="spinner inline-block mr-2"></div> Memuat data seluruh warga RT...</div>';

  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            _invWargaAll = r.data || [];
            renderListCariWargaPjm(_invWargaAll);
          }
        } catch(e) {}
      })
      .getWargaDanAnggotaList();
  }
}

function filterCariWargaPjm() {
  var q = (safeVal('cari-warga-pjm-input') || '').toLowerCase().trim();
  var filtered = _invWargaAll.filter(function(w) {
    return !q || ((w.nama || '') + ' ' + (w.nik || '') + ' ' + (w.alamat || '') + ' ' + (w.no_rumah || '') + ' ' + (w.nama_kk || '')).toLowerCase().includes(q);
  });
  renderListCariWargaPjm(filtered);
}

function renderListCariWargaPjm(list) {
  var container = document.getElementById('list-cari-warga-pjm-container');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="py-8 text-center text-gray-400">Data warga tidak ditemukan</div>';
    return;
  }

  var html = '';
  list.forEach(function(w) {
    var badgeTipe = w.tipe === 'Kepala Keluarga'
      ? '<span class="badge bg-teal-100 text-teal-800 text-[10px]">Kepala Keluarga</span>'
      : '<span class="badge bg-blue-100 text-blue-800 text-[10px]">' + esc(w.tipe) + '</span>';

    html += '<div class="py-3 px-2 flex items-center justify-between gap-3 hover:bg-gray-50 rounded-lg transition">' +
      '<div>' +
      '  <div class="flex items-center gap-2">' +
      '    <span class="font-bold text-gray-800 text-xs">' + esc(w.nama) + '</span> ' + badgeTipe +
      '  </div>' +
      '  <div class="text-[11px] text-gray-500 mt-0.5">' +
      (w.no_rumah ? ('Rumah: <strong>' + esc(w.no_rumah) + '</strong> &bull; ') : '') +
      '    <span>KK: ' + esc(w.nama_kk || '-') + '</span> &bull; ' +
      '    <span>' + esc(w.alamat || '-') + '</span>' +
      '  </div>' +
      '</div>' +
      '<button type="button" onclick="pilihWargaUntukPeminjaman(\'' + esc(w.id) + '\')" class="btn btn-sm btn-primary bg-teal-600 hover:bg-teal-700 text-xs cursor-pointer flex-shrink-0">' +
      '  <i class="fas fa-check"></i> Pilih' +
      '</button>' +
      '</div>';
  });

  container.innerHTML = html;
}

function pilihWargaUntukPeminjaman(idWarga) {
  var w = _invWargaAll.find(function(x) { return x.id === idWarga; });
  if (w) {
    safeVal('pjm-peminjam', w.nama);
    safeVal('pjm-id-kk', w.id_kk || '');
    safeVal('pjm-alamat', w.no_rumah || w.alamat || '');
    if (w.no_telp) safeVal('pjm-telp', w.no_telp);

    var info = document.getElementById('pjm-warga-info');
    if (info) {
      info.classList.remove('hidden');
      info.innerHTML = '<i class="fas fa-check-circle mr-1"></i> Terpilih: <strong>' + esc(w.nama) + '</strong> (' + esc(w.tipe) + ') &bull; KK: ' + esc(w.nama_kk);
    }
  }
  closeModal('modal-cari-warga-pjm');
}


// ── 5D. Cari Kepala Keluarga (Lokasi Penyimpanan Rumah Warga) ─
var _targetKkPenyimpanan = 'barang';

function openModalCariKKPenyimpanan(target) {
  _targetKkPenyimpanan = target || 'barang';
  safeVal('cari-kk-penyimpanan-input', '');

  if (_invWargaAll.length === 0) {
    var container = document.getElementById('list-cari-kk-penyimpanan-container');
    if (container) container.innerHTML = '<div class="py-8 text-center text-gray-400"><div class="spinner inline-block mr-2"></div> Memuat daftar Kepala Keluarga...</div>';
    
    if (typeof google !== 'undefined' && google.script && google.script.run) {
      google.script.run
        .withSuccessHandler(function(res) {
          try {
            var r = (typeof res === 'string') ? JSON.parse(res) : res;
            if (r && r.success) {
              _invWargaAll = r.data || [];
              filterCariKKPenyimpanan();
            }
          } catch(e) {}
        })
        .getWargaDanAnggotaList();
    }
  } else {
    filterCariKKPenyimpanan();
  }

  openModal('modal-cari-kk-penyimpanan');
  setTimeout(function() {
    var inp = document.getElementById('cari-kk-penyimpanan-input');
    if (inp) inp.focus();
  }, 100);
}

function filterCariKKPenyimpanan() {
  var q = (safeVal('cari-kk-penyimpanan-input') || '').toLowerCase().trim();
  var kkOnly = _invWargaAll.filter(function(w) { return w.tipe === 'Kepala Keluarga'; });

  var filtered = kkOnly.filter(function(w) {
    return !q || ((w.nama || '') + ' ' + (w.nik || '') + ' ' + (w.alamat || '') + ' ' + (w.no_rumah || '')).toLowerCase().includes(q);
  });

  renderListCariKKPenyimpanan(filtered);
}

function renderListCariKKPenyimpanan(list) {
  var container = document.getElementById('list-cari-kk-penyimpanan-container');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="py-8 text-center text-gray-400">Kepala Keluarga tidak ditemukan</div>';
    return;
  }

  var html = '';
  list.forEach(function(w) {
    html += '<div class="py-3 px-2 flex items-center justify-between gap-3 hover:bg-amber-50/60 rounded-lg transition">' +
      '<div class="flex items-center gap-3">' +
      '  <div class="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-xs flex-shrink-0">' +
      '    <i class="fas fa-home"></i>' +
      '  </div>' +
      '  <div>' +
      '    <div class="flex items-center gap-2">' +
      '      <span class="font-bold text-gray-800 text-xs">' + esc(w.nama) + '</span> ' +
      '      <span class="badge bg-amber-100 text-amber-800 text-[10px]">Kepala Keluarga</span>' +
      '    </div>' +
      '    <div class="text-[11px] text-gray-500 mt-0.5">' +
      (w.no_rumah ? ('Rumah: <strong>' + esc(w.no_rumah) + '</strong> &bull; ') : '') +
      '      <span>' + esc(w.alamat || '-') + '</span>' +
      (w.nik ? (' &bull; <span class="font-mono text-gray-400">NIK: ' + esc(w.nik) + '</span>') : '') +
      '    </div>' +
      '  </div>' +
      '</div>' +
      '<button type="button" onclick="pilihKKPenyimpanan(\'' + esc(w.id) + '\')" class="btn btn-sm btn-primary bg-amber-600 hover:bg-amber-700 text-white text-xs cursor-pointer flex-shrink-0 flex items-center gap-1">' +
      '  <i class="fas fa-check"></i> Pilih' +
      '</button>' +
      '</div>';
  });

  container.innerHTML = html;
}

function pilihKKPenyimpanan(idKK) {
  var w = _invWargaAll.find(function(x) { return x.id === idKK; });
  if (w) {
    var prefix = _targetKkPenyimpanan; // 'barang' atau 'pbl'
    safeVal(prefix + '-lokasi-warga-nama', w.nama);
    safeVal(prefix + '-lokasi-warga-id-kk', w.id_kk || w.id);

    var info = document.getElementById(prefix + '-lokasi-warga-info');
    if (info) {
      info.classList.remove('hidden');
      info.innerHTML = '<i class="fas fa-check-circle mr-1"></i> Terpilih: <strong>' + esc(w.nama) + '</strong>' + (w.no_rumah ? (' &bull; Rumah No. ' + esc(w.no_rumah)) : '') + (w.alamat ? (' (' + esc(w.alamat) + ')') : '');
    }
  }
  closeModal('modal-cari-kk-penyimpanan');
}


// ── 6. PDF Ekspor & Cetak ───────────────────────────────────
function eksporInventarisPDF() {
  var btn = document.getElementById('btn-ekspor-pdf-inv');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...';
  }

  var filter = {
    search   : safeVal('inv-search-nama').trim(),
    kategori : safeVal('inv-filter-kategori'),
    kondisi  : safeVal('inv-filter-kondisi')
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (!r.success) { showToast(r.message, 'error'); return; }

        // Download otomatis
        if (r.data && r.data.base64) {
          var a = document.createElement('a');
          a.href = r.data.base64;
          a.download = r.data.filename || 'Laporan_Inventaris.pdf';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        }

        // Tampilkan pratinjau modal
        var iframe = document.getElementById('iframe-pdf-inventaris');
        if (iframe && r.data.html) {
          iframe.srcdoc = r.data.html;
          openModal('modal-pdf-inventaris');
        }

        showToast('Laporan inventaris PDF berhasil dibuat', 'success');
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast('Gagal membuat PDF: ' + err.message, 'error');
    })
    .exportInventarisPDF(filter);
}

function cetakIframePDF(iframeId) {
  var iframe = document.getElementById(iframeId);
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }
}


// ── Utility Helpers ─────────────────────────────────────────
function todayInputDate() {
  return new Date().toISOString().slice(0, 10);
}

function formatInputDate(val) {
  if (!val) return '';
  var parts = String(val).split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return parts[2] + '/' + parts[1] + '/' + parts[0];
  }
  return val;
}

function tglToInputDate(val) {
  if (!val) return '';
  var parts = String(val).split('/');
  if (parts.length === 3) {
    return parts[2] + '-' + parts[1].padStart(2,'0') + '-' + parts[0].padStart(2,'0');
  }
  return val;
}

function esc(s) {
  if (!s && s !== 0) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── Manajemen Kategori Inventaris Dinamis ───────────────────
var _daftarKategoriInvList = ['Peralatan', 'Furnitur', 'Elektronik', 'Alat Kebersihan', 'Alat Keamanan', 'Tenda & Panggung', 'Lainnya'];

function loadDaftarKategoriInv() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    updateKategoriInvDropdowns();
    return;
  }
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && Array.isArray(r.data) && r.data.length > 0) {
          _daftarKategoriInvList = r.data;
          updateKategoriInvDropdowns();
        }
      } catch(e) {}
    })
    .getDaftarKategoriInventaris();
}

function updateKategoriInvDropdowns() {
  var filterSel = document.getElementById('inv-filter-kategori');
  if (filterSel) {
    var cur = filterSel.value;
    filterSel.innerHTML = '<option value="">Semua Kategori</option>' +
      _daftarKategoriInvList.map(function(k) {
        return '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(k) + '</option>';
      }).join('');
  }

  var brgSel = document.getElementById('barang-kategori');
  if (brgSel) {
    var curB = brgSel.value || _daftarKategoriInvList[0];
    brgSel.innerHTML = _daftarKategoriInvList.map(function(k) {
      return '<option value="' + esc(k) + '"' + (k === curB ? ' selected' : '') + '>' + esc(k) + '</option>';
    }).join('');
  }

  var pblSel = document.getElementById('pbl-kategori-baru');
  if (pblSel) {
    var curP = pblSel.value || _daftarKategoriInvList[0];
    pblSel.innerHTML = _daftarKategoriInvList.map(function(k) {
      return '<option value="' + esc(k) + '"' + (k === curP ? ' selected' : '') + '>' + esc(k) + '</option>';
    }).join('');
  }
}

function openModalKelolaKategoriInv() {
  var isLeader = window.isKetuaOrSuperAdmin ? window.isKetuaOrSuperAdmin() : false;
  if (!isLeader) {
    return showToast('Akses ditolak: Hanya Ketua RT dan Super Admin yang berhak mengelola kategori inventaris', 'error');
  }

  safeVal('inp-tambah-kategori-inv', '');
  if (_daftarKategoriInvList.length === 0) {
    loadDaftarKategoriInv();
  }
  renderDaftarKategoriInvListUI();
  openModal('modal-kelola-kategori-inv');
  setTimeout(function() {
    var inp = document.getElementById('inp-tambah-kategori-inv');
    if (inp) inp.focus();
  }, 100);
}

function renderDaftarKategoriInvListUI() {
  var container = document.getElementById('list-kelola-kategori-inv-container');
  if (!container) return;
  if (!_daftarKategoriInvList || _daftarKategoriInvList.length === 0) {
    container.innerHTML = '<div class="p-4 text-center text-gray-400 text-xs">Belum ada daftar kategori</div>';
    return;
  }
  var html = '';
  _daftarKategoriInvList.forEach(function(item, idx) {
    html += '<div class="p-3 flex items-center justify-between hover:bg-gray-50 transition gap-2">' +
      '<div class="flex items-center gap-2.5">' +
      '  <span class="w-6 h-6 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs">' + (idx + 1) + '</span>' +
      '  <span class="font-semibold text-gray-800 text-xs">' + esc(item) + '</span>' +
      '</div>' +
      '<div class="flex items-center gap-1.5">' +
      '  <button type="button" onclick="editKategoriInvItem(' + idx + ')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Edit Kategori"><i class="fa fa-edit"></i> Edit</button>' +
      '  <button type="button" onclick="hapusKategoriInvItem(' + idx + ')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Hapus Kategori"><i class="fa fa-trash"></i> Hapus</button>' +
      '</div>' +
      '</div>';
  });
  container.innerHTML = html;
}

function tambahKategoriInvBaru() {
  var inp = document.getElementById('inp-tambah-kategori-inv');
  var val = inp ? inp.value.trim() : '';
  if (!val) return showToast('Ketik nama kategori terlebih dahulu', 'warning');
  if (_daftarKategoriInvList.some(function(item) { return item.toLowerCase() === val.toLowerCase(); })) {
    return showToast('Kategori "' + val + '" sudah ada di daftar', 'warning');
  }
  _daftarKategoriInvList.push(val);
  inp.value = '';
  renderDaftarKategoriInvListUI();
  updateKategoriInvDropdowns();
  saveDaftarKategoriInvKeServer();
}

function editKategoriInvItem(idx) {
  var currentVal = _daftarKategoriInvList[idx];
  var baru = prompt('Ubah nama kategori inventaris:', currentVal);
  if (baru === null) return;
  baru = baru.trim();
  if (!baru) return showToast('Nama kategori tidak boleh kosong', 'warning');
  if (baru !== currentVal) {
    _daftarKategoriInvList[idx] = baru;
    renderDaftarKategoriInvListUI();
    updateKategoriInvDropdowns();
    saveDaftarKategoriInvKeServer();
  }
}

function hapusKategoriInvItem(idx) {
  var nama = _daftarKategoriInvList[idx];
  if (!confirm('Hapus kategori "' + nama + '" dari pilihan inventaris?')) return;
  _daftarKategoriInvList.splice(idx, 1);
  renderDaftarKategoriInvListUI();
  updateKategoriInvDropdowns();
  saveDaftarKategoriInvKeServer();
}

function resetKategoriInvKeDefault() {
  if (!confirm('Kembalikan daftar kategori inventaris ke preset standar?')) return;
  _daftarKategoriInvList = ['Peralatan', 'Furnitur', 'Elektronik', 'Alat Kebersihan', 'Alat Keamanan', 'Tenda & Panggung', 'Lainnya'];
  renderDaftarKategoriInvListUI();
  updateKategoriInvDropdowns();
  saveDaftarKategoriInvKeServer();
}

function saveDaftarKategoriInvKeServer() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) return;
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) showToast(r.message || 'Kategori inventaris berhasil diperbarui', 'success');
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      showToast('Gagal menyimpan: ' + err.message, 'error');
    })
    .simpanDaftarKategoriInventaris(_daftarKategoriInvList);
}

// ── Inisialisasi Otomatis SPA ────────────────────────────────
function initInventarisPage() {
  try {
    var canManage = window.canUserManageModule ? window.canUserManageModule('inventaris') : (typeof hasAccess === 'function' ? hasAccess('inventaris', 'add') : true);
    if (!canManage) {
      safeHide('btn-tambah-barang-manual');
      safeHide('btn-catat-pembelian');
      safeHide('btn-tambah-pinjam');
    }
    // Tombol Kelola Kategori Inventaris HANYA untuk Ketua RT dan Super Admin (disembunyikan untuk warga & pengurus lain)
    var isLeader = window.isKetuaOrSuperAdmin ? window.isKetuaOrSuperAdmin() : false;
    if (!isLeader) {
      safeHide('btn-kelola-kategori-inv');
      safeHide('btn-kelola-kategori-inv-modal');
      safeHide('btn-kelola-kategori-inv-pbl');
    } else {
      safeShow('btn-kelola-kategori-inv');
      safeShow('btn-kelola-kategori-inv-modal');
      safeShow('btn-kelola-kategori-inv-pbl');
    }
  } catch(e) {}
  loadDaftarKategoriInv();
  loadInventaris();
  updateInvSummary();
}

window.initInventarisPage = initInventarisPage;

// Initialized dynamically via renderPage('inventaris')