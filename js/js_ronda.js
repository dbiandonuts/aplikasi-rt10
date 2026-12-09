// ── DATA GLOBAL MODUL RONDA ──────────────────────────────────
var dataKelompokRondaRaw = [];
var dataJadwalRondaRaw = [];
var dataPresensiRondaRaw = [];
var listAnggotaKelompokSedangDiedit = []; // Array of { id, nama, tipe, nik, no_rumah, alamat, nama_kk }
var modePilihWargaRonda = 'anggota'; // 'anggota' atau 'koordinator'
var listWargaDanAnggotaRonda = [];
var kategoriWargaRondaAktif = 'Semua';

function initRondaPage() {
  try {
    var canManage = window.canUserManageModule ? window.canUserManageModule('ronda') : true;
    var btnTambahKelompok = document.getElementById('btn-tambah-kelompok-ronda');
    if (btnTambahKelompok) btnTambahKelompok.style.display = canManage ? '' : 'none';
    var btnCatatPresensi = document.getElementById('btn-catat-presensi-ronda');
    if (btnCatatPresensi) btnCatatPresensi.style.display = canManage ? '' : 'none';
    var btnCatatPresensi2 = document.getElementById('btn-catat-presensi-ronda-tab2');
    if (btnCatatPresensi2) btnCatatPresensi2.style.display = canManage ? '' : 'none';
    var cardFormJadwal = document.getElementById('card-form-jadwal-ronda');
    if (cardFormJadwal) cardFormJadwal.style.display = canManage ? '' : 'none';
  } catch(e) {}

  loadRondaData();
  loadWargaDanAnggotaForRonda();
  initFormJadwalDefaults();
}

function loadRondaData() {
  loadKelompokRondaList();
  loadJadwalRondaList();
  loadPresensiRondaList();
}

function initFormJadwalDefaults() {
  var tglEl = document.getElementById('form-jadwal-tanggal');
  if (tglEl && !tglEl.value) {
    tglEl.value = todayStringForInput();
  }
  onTanggalJadwalChanged();
}

function onTanggalJadwalChanged() {
  var tglVal = safeVal('form-jadwal-tanggal');
  if (!tglVal) return;
  var hariName = getHariNameFromDate(tglVal);
  safeVal('form-jadwal-hari', hariName);
}

function getHariNameFromDate(dateStr) {
  if (!dateStr) return '';
  var days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var parts = String(dateStr).split('-');
  if (parts.length === 3) {
    var d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    return days[d.getDay()];
  }
  return '';
}

// ── 1. DAFTAR KELOMPOK RONDA ─────────────────────────────────
function loadKelompokRondaList() {
  var tbody = document.getElementById('tbody-daftar-kelompok-ronda');
  var cached = null;
  try { var raw = sessionStorage.getItem('RT_CACHE_RONDA_KELOMPOK'); if (raw) cached = JSON.parse(raw); } catch(e) {}
  if (cached && Array.isArray(cached) && cached.length > 0) {
    dataKelompokRondaRaw = cached;
    updateRondaStats();
    renderDaftarKelompokRondaTable(cached);
    populateKelompokDropdownPresensi();
  } else if (tbody) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-10"><div class="spinner"></div><p class="text-xs text-gray-400 mt-2">Memuat daftar kelompok ronda...</p></td></tr>';
  }

  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            dataKelompokRondaRaw = r.data || [];
            try { sessionStorage.setItem('RT_CACHE_RONDA_KELOMPOK', JSON.stringify(dataKelompokRondaRaw)); } catch(e) {}
            updateRondaStats();
            renderDaftarKelompokRondaTable(dataKelompokRondaRaw);
            populateKelompokDropdownPresensi();
          } else {
            showTableKelompokEmpty('Gagal memuat: ' + (r ? r.message : 'Unknown error'));
          }
        } catch(e) {
          console.error('loadKelompokRondaList render error:', e);
          showTableKelompokEmpty('Gagal memproses data kelompok: ' + e.message);
        }
      })
      .withFailureHandler(function(err) {
        showTableKelompokEmpty(err.message);
      })
      .getAllRondaKelompok();
  }
}

function showTableKelompokEmpty(msg) {
  var tbody = document.getElementById('tbody-daftar-kelompok-ronda');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-gray-400 text-xs">' +
      '<i class="fa fa-users-slash text-2xl mb-1 text-gray-300"></i>' +
      '<p>' + (msg || 'Belum ada kelompok ronda terdaftar') + '</p>' +
      '</td></tr>';
  }
}

function renderDaftarKelompokRondaTable(list) {
  var tbody = document.getElementById('tbody-daftar-kelompok-ronda');
  if (!tbody) return;

  if (!list || list.length === 0) {
    showTableKelompokEmpty('Belum ada kelompok ronda yang dibuat. Silakan klik Tambah Kelompok Ronda.');
    return;
  }

  function esc(s) { return String(s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;'); }

  var canManage = window.canUserManageModule ? window.canUserManageModule('ronda') : true;

  var html = list.map(function(k, idx) {
    var anggotaList = k.anggota || [];

    var anggotaHtml = '';
    if (anggotaList.length === 0) {
      anggotaHtml = '<span class="text-xs text-gray-400 italic">Belum ada anggota ditentukan</span>';
    } else {
      anggotaHtml = '<div class="flex flex-wrap gap-1.5 py-1">';
      anggotaList.forEach(function(a, aIdx) {
        var isObj = (a && typeof a === 'object');
        var aNama = isObj ? (a.nama || a.Nama || '-') : String(a || '-');
        var isKoord = isObj && (a.tipe === 'Koordinator' || a.is_koordinator || (k.koordinator && String(k.koordinator).trim().toLowerCase() === aNama.trim().toLowerCase()));
        var isKK = isObj && (a.tipe === 'Kepala Keluarga');
        var aRumah = isObj ? (a.no_rumah || a.No_Rumah || '') : '';

        var badgeColor = isKoord ? 'bg-teal-50 text-teal-800 border-teal-300 font-semibold' : (isKK ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200');
        var iconCrown = isKoord ? '<i class="fa fa-user-shield text-teal-600 mr-1 text-[9px]"></i>' : (isKK ? '<i class="fa fa-crown text-amber-500 mr-1 text-[9px]"></i>' : '<i class="fa fa-user text-blue-400 mr-1 text-[9px]"></i>');

        anggotaHtml += '<span class="inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-lg border ' + badgeColor + '">' +
          iconCrown + (aIdx + 1) + '. ' + esc(aNama) +
          (isKoord ? ' <span class="text-teal-700 font-bold text-[9px] ml-0.5">(Koord)</span>' : '') +
          (aRumah ? (' <span class="text-gray-400 text-[10px]">(' + esc(aRumah) + ')</span>') : '') +
          '</span>';
      });
      anggotaHtml += '</div>';
    }

    var koordHtml = '<div class="text-xs font-semibold text-gray-800">' + (k.koordinator ? esc(k.koordinator) : '<span class="text-gray-400 italic">Belum ada koordinator</span>') + '</div>';
    var rawTelp = String(k.telp_koordinator || '').trim();
    if (rawTelp) {
      var waDigits = rawTelp.replace(/[^0-9]/g, '');
      if (waDigits.indexOf('0') === 0) waDigits = '62' + waDigits.substring(1);
      else if (waDigits.indexOf('8') === 0) waDigits = '62' + waDigits;
      koordHtml += '<div class="text-[11px] text-teal-600 font-mono mt-0.5"><a href="https://wa.me/' + waDigits + '" target="_blank" class="hover:underline"><i class="fab fa-whatsapp mr-1 text-emerald-500"></i>' + esc(rawTelp) + '</a></div>';
    }

    return '<tr>' +
      '<td class="text-center font-bold text-gray-500">' + (idx + 1) + '</td>' +
      '<td>' +
      '  <div class="font-bold text-gray-800 text-sm flex items-center gap-1.5">' +
      '    <span>' + esc(k.nama_kelompok) + '</span>' +
      '  </div>' +
      '  <div class="text-[11px] text-gray-400 mt-0.5"><i class="fa fa-user-shield mr-1 text-teal-600"></i>' + anggotaList.length + ' Personel' + (k.keterangan ? ' &bull; ' + esc(k.keterangan) : '') + '</div>' +
      '</td>' +
      '<td>' + koordHtml + '</td>' +
      '<td>' + anggotaHtml + '</td>' +
      (canManage ? ('<td class="text-center">' +
      '  <div class="flex items-center justify-center gap-1.5">' +
      '    <button type="button" onclick="editKelompokRonda(\'' + esc(k.id) + '\')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 hover:bg-blue-50 text-xs px-2.5 py-1 flex items-center gap-1 cursor-pointer" title="Edit Kelompok Ronda">' +
      '      <i class="fa fa-pencil-alt"></i> Edit' +
      '    </button>' +
      '    <button type="button" onclick="hapusKelompokRonda(\'' + esc(k.id) + '\', \'' + esc(k.nama_kelompok) + '\')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800 hover:bg-red-50 text-xs px-2.5 py-1 flex items-center gap-1 cursor-pointer" title="Hapus Kelompok">' +
      '      <i class="fa fa-trash"></i> Hapus' +
      '    </button>' +
      '  </div>' +
      '</td>') : '<td class="text-center text-gray-400 text-xs">-</td>') +
      '</tr>';
  }).join('');

  tbody.innerHTML = html;
}

function filterKelompokRonda() {
  var q = (safeVal('filter-ronda-search') || '').toLowerCase().trim();

  var filtered = dataKelompokRondaRaw.filter(function(k) {
    if (!q) return true;
    var matchNama = (k.nama_kelompok || '').toLowerCase().indexOf(q) !== -1;
    var matchKoord = (k.koordinator || '').toLowerCase().indexOf(q) !== -1;
    var matchKet = (k.keterangan || '').toLowerCase().indexOf(q) !== -1;
    var matchAnggota = (k.anggota || []).some(function(a) {
      return (a.nama || '').toLowerCase().indexOf(q) !== -1 || (a.no_rumah || '').toLowerCase().indexOf(q) !== -1;
    });
    return matchNama || matchKoord || matchKet || matchAnggota;
  });

  renderDaftarKelompokRondaTable(filtered);
}

// ── 2. TABEL JADWAL PELAKSANAAN RONDA (PER TANGGAL) ──────────
function loadJadwalRondaList() {
  var tbody = document.getElementById('tbody-jadwal-pelaksanaan-ronda');
  var cached = null;
  try { var raw = sessionStorage.getItem('RT_CACHE_RONDA_JADWAL'); if (raw) cached = JSON.parse(raw); } catch(e) {}
  if (cached && Array.isArray(cached) && cached.length > 0) {
    dataJadwalRondaRaw = cached;
    safeText('badge-count-jadwal-ronda', cached.length + ' Jadwal');
    renderJadwalRondaTable(cached);
    updateRondaStats();
  } else if (tbody) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-8"><div class="spinner"></div><p class="text-xs text-gray-400 mt-2">Memuat jadwal pelaksanaan ronda...</p></td></tr>';
  }

  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            dataJadwalRondaRaw = r.data || [];
            try { sessionStorage.setItem('RT_CACHE_RONDA_JADWAL', JSON.stringify(dataJadwalRondaRaw)); } catch(e) {}
            safeText('badge-count-jadwal-ronda', dataJadwalRondaRaw.length + ' Jadwal');
            renderJadwalRondaTable(dataJadwalRondaRaw);
            updateRondaStats();
          } else {
            showTableJadwalEmpty('Gagal memuat: ' + (r ? r.message : 'Unknown error'));
          }
        } catch(e) {
          showTableJadwalEmpty('Format jadwal tidak sesuai');
        }
      })
      .withFailureHandler(function(err) {
        showTableJadwalEmpty(err.message);
      })
      .getAllRondaJadwal();
  }
}

function showTableJadwalEmpty(msg) {
  var tbody = document.getElementById('tbody-jadwal-pelaksanaan-ronda');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-8 text-gray-400 text-xs">' +
      '<i class="fa fa-calendar-times text-2xl mb-1 text-gray-300"></i>' +
      '<p>' + (msg || 'Belum ada jadwal penugasan ronda yang disimpan.') + '</p>' +
      '</td></tr>';
  }
}

function renderJadwalRondaTable(list) {
  var tbody = document.getElementById('tbody-jadwal-pelaksanaan-ronda');
  if (!tbody) return;

  if (!list || list.length === 0) {
    showTableJadwalEmpty('Belum ada jadwal pelaksanaan ronda. Tentukan tanggal dan kelompok pada form di atas.');
    return;
  }

  function esc(s) { return String(s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;'); }

  var canManage = window.canUserManageModule ? window.canUserManageModule('ronda') : true;

  var hariColors = {
    'Senin': 'badge-blue',
    'Selasa': 'badge-teal',
    'Rabu': 'badge-emerald',
    'Kamis': 'badge-amber',
    'Jumat': 'badge-indigo',
    'Sabtu': 'badge-purple',
    'Minggu': 'badge-rose'
  };

  var html = list.map(function(j, idx) {
    var anggotaList = j.anggota || [];
    var anggotaHtml = '';
    if (anggotaList.length === 0) {
      anggotaHtml = '<span class="text-xs text-gray-400 italic">-</span>';
    } else {
      anggotaHtml = '<div class="flex flex-wrap gap-1 py-1 max-w-md">';
      anggotaList.forEach(function(a, aIdx) {
        anggotaHtml += '<span class="inline-flex items-center text-[10px] font-medium px-2 py-0.5 rounded bg-gray-100 text-gray-700">' +
          (aIdx + 1) + '. ' + esc(a.nama || '-') +
          '</span>';
      });
      anggotaHtml += '</div>';
    }

    var badgeHariCls = hariColors[j.hari] || 'badge-gray';

    return '<tr>' +
      '<td class="text-center font-bold text-gray-500">' + (idx + 1) + '</td>' +
      '<td class="font-bold text-gray-800 whitespace-nowrap"><i class="fa fa-calendar-alt text-teal-600 mr-1.5"></i>' + (j.tanggal || '-') + '</td>' +
      '<td><span class="badge ' + badgeHariCls + ' text-[10px]">' + (j.hari || '-') + '</span></td>' +
      '<td class="font-bold text-teal-800">' + esc(j.nama_kelompok) + '</td>' +
      '<td class="text-xs text-gray-700">' +
      '  <div class="font-semibold">' + (j.koordinator ? esc(j.koordinator) : '<span class="text-gray-400 italic">-</span>') + '</div>' +
      (j.telp_koordinator ? ('<div class="text-[10px] text-gray-500 font-mono">' + esc(j.telp_koordinator) + '</div>') : '') +
      '</td>' +
      '<td>' + anggotaHtml + '</td>' +
      (canManage ? ('<td class="text-center">' +
      '  <button type="button" onclick="hapusJadwalRondaAction(\'' + esc(j.id) + '\', \'' + esc(j.tanggal) + '\')" class="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer" title="Hapus Jadwal">' +
      '    <i class="fa fa-trash"></i>' +
      '  </button>' +
      '</td>') : '<td class="text-center text-gray-400 text-xs">-</td>') +
      '</tr>';
  }).join('');

  tbody.innerHTML = html;
}

// ── POP-UP CARI KELOMPOK UNTUK FORM JADWAL ───────────────────
function openModalPilihKelompokJadwal() {
  renderListKelompokJadwalModal(dataKelompokRondaRaw);
  openModal('modal-pilih-kelompok-jadwal');
  setTimeout(function() {
    var inp = document.getElementById('cari-kelompok-jadwal-input');
    if (inp) { inp.value = ''; inp.focus(); }
  }, 100);
}

function filterModalKelompokJadwal() {
  var q = (safeVal('cari-kelompok-jadwal-input') || '').toLowerCase().trim();
  var filtered = dataKelompokRondaRaw.filter(function(k) {
    if (!q) return true;
    var matchNama = (k.nama_kelompok || '').toLowerCase().indexOf(q) !== -1;
    var matchKoord = (k.koordinator || '').toLowerCase().indexOf(q) !== -1;
    return matchNama || matchKoord;
  });
  renderListKelompokJadwalModal(filtered);
}

function renderListKelompokJadwalModal(list) {
  var container = document.getElementById('list-kelompok-jadwal-modal');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="p-6 text-center text-gray-400 text-xs">' +
      '<i class="fa fa-users-slash text-2xl mb-1 text-gray-300"></i>' +
      '<p>Tidak ada kelompok ronda yang cocok. Buat kelompok terlebih dahulu.</p>' +
      '</div>';
    return;
  }

  function esc(s) { return String(s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;'); }

  var canManage = window.canUserManageModule ? window.canUserManageModule('ronda') : true;

  var currentSelectedId = safeVal('form-jadwal-id-kelompok');

  var html = list.map(function(k) {
    var isSel = (k.id === currentSelectedId);
    var borderCls = isSel ? 'border-teal-400 bg-teal-50/50' : 'border-gray-200 bg-white hover:bg-gray-50';

    return '<div class="p-3 rounded-xl border ' + borderCls + ' flex items-center justify-between gap-3 shadow-2xs transition">' +
      '<div class="min-w-0 flex-1">' +
      '  <h4 class="font-bold text-gray-800 text-sm">' + esc(k.nama_kelompok) + '</h4>' +
      '  <div class="text-xs text-gray-500 mt-0.5 space-y-0.5">' +
      '    <p><i class="fa fa-user-tie text-teal-600 mr-1"></i>Koordinator: <strong>' + (k.koordinator ? esc(k.koordinator) : '<span class="italic text-gray-400">Belum ada</span>') + '</strong>' + (k.telp_koordinator ? (' (' + esc(k.telp_koordinator) + ')') : '') + '</p>' +
      '    <p><i class="fa fa-users text-gray-400 mr-1"></i>' + (k.anggota ? k.anggota.length : 0) + ' Personel Anggota' + (k.keterangan ? ' &bull; ' + esc(k.keterangan) : '') + '</p>' +
      '  </div>' +
      '</div>' +
      '<button type="button" onclick="pilihKelompokUntukJadwal(\'' + esc(k.id) + '\')" class="btn btn-sm ' + (isSel ? 'btn-secondary text-teal-700 bg-teal-100' : 'btn-primary') + ' text-xs font-semibold shrink-0 cursor-pointer flex items-center gap-1">' +
      (isSel ? '<i class="fa fa-check"></i> Terpilih' : '<i class="fa fa-check-circle"></i> Pilih') +
      '</button>' +
      '</div>';
  }).join('');

  container.innerHTML = html;
}

function pilihKelompokUntukJadwal(idKelompok) {
  var k = dataKelompokRondaRaw.find(function(item) { return item.id === idKelompok; });
  if (!k) return;

  safeVal('form-jadwal-id-kelompok', k.id);
  safeVal('form-jadwal-nama-kelompok', k.nama_kelompok);
  closeModal('modal-pilih-kelompok-jadwal');
  showToast('Kelompok "' + k.nama_kelompok + '" dipilih', 'success');
}

function simpanJadwalRondaAction() {
  var tglVal = safeVal('form-jadwal-tanggal');
  var idKelVal = safeVal('form-jadwal-id-kelompok');
  var hariVal = safeVal('form-jadwal-hari');

  if (!tglVal) {
    showToast('Pilih tanggal pelaksanaan ronda', 'error');
    return;
  }
  if (!idKelVal) {
    showToast('Pilih kelompok ronda yang bertugas', 'error');
    return;
  }

  var btn = document.getElementById('btn-save-jadwal-ronda');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Menyimpan...'; }

  var payload = {
    tanggal: tglVal,
    hari: hariVal || getHariNameFromDate(tglVal),
    id_kelompok: idKelVal
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Jadwal Ronda'; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message || 'Jadwal ronda berhasil disimpan', r.success ? 'success' : 'error');
        if (r.success) {
          loadJadwalRondaList();
        }
      } catch(e) {
        showToast('Respon server tidak valid', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Jadwal Ronda'; }
      showToast('Gagal menyimpan jadwal: ' + err.message, 'error');
    })
    .saveRondaJadwal(payload);
}

function hapusJadwalRondaAction(idJadwal, tanggal) {
  var targetParam = idJadwal || tanggal;
  if (!targetParam) {
    showToast('ID atau tanggal jadwal tidak valid', 'error');
    return;
  }

  var msg = 'Hapus penugasan jadwal ronda tanggal ' + (tanggal || targetParam) + '?';

  function doDeleteJadwal() {
    confirmDelete(msg, function() {
      google.script.run
        .withSuccessHandler(function(res) {
          try {
            var r = (typeof res === 'string') ? JSON.parse(res) : res;
            showToast(r.message || 'Jadwal berhasil dihapus', r.success ? 'success' : 'error');
            if (r.success) {
              loadJadwalRondaList();
              updateRondaStats();
            }
          } catch(e) {}
        })
        .withFailureHandler(function(err) {
          showToast('Gagal menghapus jadwal: ' + err.message, 'error');
        })
        .deleteRondaJadwal(targetParam, tanggal);
    });
  }

  // Jika pengguna bukan Approver (Seksi Keamanan), gunakan persetujuan Ketua RT
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'ronda_jadwal',
      tipeAksi: 'Hapus',
      idData: targetParam,
      judulData: 'Jadwal Ronda Tanggal ' + (tanggal || targetParam),
      onDirectExecute: doDeleteJadwal
    });
    return;
  }

  doDeleteJadwal();
}

function updateRondaStats() {
  safeText('stat-ronda-total-kelompok', dataKelompokRondaRaw.length);

  var totalPersonel = 0;
  dataKelompokRondaRaw.forEach(function(k) {
    totalPersonel += (k.anggota || []).length;
  });
  safeText('stat-ronda-total-personel', totalPersonel);

  // Cari kelompok hari ini berdasarkan jadwal tanggal hari ini
  var todayDateStr = todayStringForInput();
  var jdwHariIni = dataJadwalRondaRaw.find(function(j) { return j.tanggal === todayDateStr; });

  if (jdwHariIni) {
    safeText('stat-ronda-hari-ini', jdwHariIni.hari + ': ' + jdwHariIni.nama_kelompok);
    safeText('stat-ronda-koordinator-hari-ini', 'Koordinator: ' + (jdwHariIni.koordinator || '-'));
  } else {
    var hariList = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    var namaHariIni = hariList[new Date().getDay()];
    safeText('stat-ronda-hari-ini', namaHariIni + ': ' + (dataKelompokRondaRaw.length > 0 ? dataKelompokRondaRaw[0].nama_kelompok : 'Belum dijadwalkan'));
    safeText('stat-ronda-koordinator-hari-ini', 'Koordinator: ' + (dataKelompokRondaRaw.length > 0 && dataKelompokRondaRaw[0].koordinator ? dataKelompokRondaRaw[0].koordinator : '-'));
  }
}

function hapusKoordinatorRondaForm() {
  safeVal('form-ronda-koordinator', '');
  safeVal('form-ronda-telp', '');
  showToast('Nama koordinator telah dikosongkan. Klik Simpan Kelompok untuk memperbarui.', 'info');
}

// ── 3. MODAL FORM KELOMPOK RONDA & ANGGOTA PICKER ────────────
function openModalTambahKelompokRonda() {
  safeVal('form-ronda-id', '');
  safeVal('form-ronda-nama', '');
  safeVal('form-ronda-koordinator', '');
  safeVal('form-ronda-telp', '');
  safeVal('form-ronda-keterangan', '');
  listAnggotaKelompokSedangDiedit = [];
  renderAnggotaRondaTerpilih();
  safeText('modal-kelompok-ronda-title', 'Tambah Kelompok Ronda');
  openModal('modal-kelompok-ronda');
}

function editKelompokRonda(id) {
  var k = dataKelompokRondaRaw.find(function(item) { return item.id === id; });
  if (!k) return;

  safeVal('form-ronda-id', k.id);
  safeVal('form-ronda-nama', k.nama_kelompok);
  safeVal('form-ronda-koordinator', k.koordinator || '');
  safeVal('form-ronda-telp', k.telp_koordinator || '');
  safeVal('form-ronda-keterangan', k.keterangan || '');
  listAnggotaKelompokSedangDiedit = JSON.parse(JSON.stringify(k.anggota || []));
  renderAnggotaRondaTerpilih();
  safeText('modal-kelompok-ronda-title', 'Edit Kelompok: ' + k.nama_kelompok);
  openModal('modal-kelompok-ronda');
}

function renderAnggotaRondaTerpilih() {
  var container = document.getElementById('container-anggota-ronda-terpilih');
  if (!container) return;

  safeText('badge-count-anggota-ronda', listAnggotaKelompokSedangDiedit.length + ' Orang');

  if (listAnggotaKelompokSedangDiedit.length === 0) {
    container.innerHTML = '<div class="text-center py-6 text-gray-400 text-xs">' +
      '<i class="fa fa-user-clock text-2xl mb-1 text-gray-300"></i>' +
      '<p>Belum ada anggota. Klik tombol <strong>Tambah Anggota dari Warga</strong> di atas.</p>' +
      '</div>';
    return;
  }

  var html = listAnggotaKelompokSedangDiedit.map(function(a, idx) {
    var isKK = (a.tipe === 'Kepala Keluarga');
    var badgeClass = isKK ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200';
    var iconClass  = isKK ? 'fa-crown text-amber-500' : 'fa-user text-blue-500';

    return '<div class="flex items-center justify-between p-2.5 bg-white rounded-xl border border-gray-200 gap-3 text-xs">' +
      '<div class="flex items-center gap-2.5 min-w-0 flex-1">' +
      '  <span class="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center font-bold text-gray-500 text-[10px]">' + (idx + 1) + '</span>' +
      '  <div class="min-w-0 flex-1">' +
      '    <div class="flex items-center gap-2 flex-wrap">' +
      '      <span class="font-bold text-gray-800">' + (a.nama || '-') + '</span>' +
      '      <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full border ' + badgeClass + '">' + (a.tipe || 'Warga') + '</span>' +
      '    </div>' +
      '    <p class="text-[11px] text-gray-500 mt-0.5">' +
      (a.no_rumah ? ('Rumah ' + a.no_rumah + ' - ') : '') + (a.alamat || '') +
      (!isKK && a.nama_kk && a.nama_kk !== '-' ? (' (KK: ' + a.nama_kk + ')') : '') +
      '    </p>' +
      '  </div>' +
      '</div>' +
      '<button type="button" onclick="hapusAnggotaDariKelompok(' + idx + ')" class="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 cursor-pointer" title="Hapus dari kelompok ini">' +
      '  <i class="fa fa-trash-alt"></i>' +
      '</button>' +
      '</div>';
  }).join('');

  container.innerHTML = html;
}

function hapusAnggotaDariKelompok(idx) {
  listAnggotaKelompokSedangDiedit.splice(idx, 1);
  renderAnggotaRondaTerpilih();
}

// ── POPUP CARI WARGA UNTUK RONDA ─────────────────────────────
function loadWargaDanAnggotaForRonda() {
  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            listWargaDanAnggotaRonda = r.data || [];
            updateWargaCountsRonda();
          }
        } catch(e){}
      })
      .getWargaDanAnggotaList();
  }
}

function updateWargaCountsRonda() {
  var total = listWargaDanAnggotaRonda.length;
  var countKK = listWargaDanAnggotaRonda.filter(function(w) { return w.tipe === 'Kepala Keluarga'; }).length;
  var countAngg = total - countKK;

  var elTotal = document.getElementById('count-ronda-semua-warga');
  var elKK = document.getElementById('count-ronda-kk-warga');
  var elAngg = document.getElementById('count-ronda-anggota-warga');
  if (elTotal) elTotal.textContent = total;
  if (elKK)    elKK.textContent = countKK;
  if (elAngg)  elAngg.textContent = countAngg;
}

function openModalCariWargaAnggotaRonda() {
  modePilihWargaRonda = 'anggota';
  safeText('modal-cari-warga-ronda-title', 'Pilih Personel Anggota Ronda (KK & Anggota)');
  openModalCariWargaRondaCore();
}

function openModalCariWargaKoordinatorRonda() {
  modePilihWargaRonda = 'koordinator';
  safeText('modal-cari-warga-ronda-title', 'Pilih Koordinator Kelompok Ronda');
  openModalCariWargaRondaCore();
}

function openModalCariWargaRondaCore() {
  var inp = document.getElementById('cari-warga-ronda-input');
  if (inp) inp.value = '';
  kategoriWargaRondaAktif = 'Semua';
  updateKategoriTabRondaUI();

  if (listWargaDanAnggotaRonda.length === 0) {
    loadWargaDanAnggotaForRonda();
  }
  renderCariWargaRondaList(listWargaDanAnggotaRonda);
  openModal('modal-cari-warga-ronda');

  setTimeout(function() {
    var searchEl = document.getElementById('cari-warga-ronda-input');
    if (searchEl) searchEl.focus();
  }, 100);
}

function setKategoriWargaRonda(kat) {
  kategoriWargaRondaAktif = kat;
  updateKategoriTabRondaUI();
  filterCariWargaRonda();
}

function updateKategoriTabRondaUI() {
  var tabSemua = document.getElementById('tab-ronda-warga-semua');
  var tabKK    = document.getElementById('tab-ronda-warga-kk');
  var tabAngg  = document.getElementById('tab-ronda-warga-anggota');

  [tabSemua, tabKK, tabAngg].forEach(function(btn) {
    if (!btn) return;
    btn.className = 'px-3 py-1 rounded-full font-semibold bg-gray-100 text-gray-600 hover:bg-gray-200 cursor-pointer transition';
  });

  if (kategoriWargaRondaAktif === 'Semua' && tabSemua) {
    tabSemua.className = 'px-3 py-1 rounded-full font-semibold bg-teal-600 text-white cursor-pointer transition';
  } else if (kategoriWargaRondaAktif === 'Kepala Keluarga' && tabKK) {
    tabKK.className = 'px-3 py-1 rounded-full font-semibold bg-amber-500 text-white cursor-pointer transition';
  } else if (kategoriWargaRondaAktif === 'Anggota Keluarga' && tabAngg) {
    tabAngg.className = 'px-3 py-1 rounded-full font-semibold bg-blue-600 text-white cursor-pointer transition';
  }
}

function filterCariWargaRonda() {
  var q = (document.getElementById('cari-warga-ronda-input')?.value || '').toLowerCase().trim();

  var filtered = listWargaDanAnggotaRonda.filter(function(w) {
    if (kategoriWargaRondaAktif === 'Kepala Keluarga' && w.tipe !== 'Kepala Keluarga') return false;
    if (kategoriWargaRondaAktif === 'Anggota Keluarga' && w.tipe === 'Kepala Keluarga') return false;

    if (!q) return true;
    var matchNama    = (w.nama || '').toLowerCase().indexOf(q) !== -1;
    var matchNIK     = (w.nik || '').toLowerCase().indexOf(q) !== -1;
    var matchRumah   = (w.no_rumah || '').toLowerCase().indexOf(q) !== -1;
    var matchKK      = (w.nama_kk || '').toLowerCase().indexOf(q) !== -1;
    var matchAlamat  = (w.alamat || '').toLowerCase().indexOf(q) !== -1;
    return matchNama || matchNIK || matchRumah || matchKK || matchAlamat;
  });

  renderCariWargaRondaList(filtered);
}

function renderCariWargaRondaList(list) {
  var container = document.getElementById('cari-warga-ronda-list');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="text-center py-8 text-gray-400 text-xs">' +
      '<i class="fa fa-user-slash text-2xl mb-2 text-gray-300"></i>' +
      '<p>Tidak ada warga yang sesuai.</p>' +
      '</div>';
    return;
  }

  function esc(s) { return String(s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;'); }

  var canManage = window.canUserManageModule ? window.canUserManageModule('ronda') : true;

  var currentEditingId = safeVal('form-ronda-id');
  var html = '';
  list.forEach(function(w) {
    var isKK = (w.tipe === 'Kepala Keluarga');
    var badgeClass = isKK ? 'bg-amber-100 text-amber-800 border-amber-200' : 'bg-blue-50 text-blue-700 border-blue-200';
    var iconClass  = isKK ? 'fa-crown text-amber-500' : 'fa-user text-blue-500';

    // Cek apakah sudah ada di list anggota
    var sudahTerpilih = (modePilihWargaRonda === 'anggota') && listAnggotaKelompokSedangDiedit.some(function(item) {
      return item.id === w.id || (item.nama && item.nama.toLowerCase() === (w.nama || '').toLowerCase());
    });

    // Cek apakah warga ini sudah ikut kelompok ronda lain
    var ikutKelompokLain = [];
    (dataKelompokRondaRaw || []).forEach(function(k) {
      if (k.id !== currentEditingId) {
        var ada = (k.anggota || []).some(function(a) {
          var aId = typeof a === 'object' ? a.id : '';
          var aNama = typeof a === 'object' ? (a.nama || a.Nama || '') : String(a);
          return (aId && aId === w.id) || (aNama && aNama.trim().toLowerCase() === String(w.nama || '').trim().toLowerCase());
        });
        if (ada) ikutKelompokLain.push(k.nama_kelompok);
      }
    });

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
    if (w.no_rumah || w.alamat) html += '<span><i class="fa fa-home text-gray-400 mr-1"></i>' + (w.no_rumah ? ('Rumah ' + w.no_rumah + ' - ') : '') + (w.alamat || '') + '</span>';
    if (!isKK && w.nama_kk && w.nama_kk !== '-') html += '<span class="text-gray-400">KK: ' + w.nama_kk + '</span>';
    html += '      </div>';
    if (ikutKelompokLain.length > 0) {
      html += '      <div class="mt-1.5"><span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"><i class="fa fa-info-circle text-amber-500"></i> Terdaftar di kelompok: ' + esc(ikutKelompokLain.join(', ')) + '</span></div>';
    }
    html += '    </div>';
    html += '  </div>';

    if (sudahTerpilih) {
      html += '  <span class="px-3 py-1.5 text-xs font-semibold text-gray-400 bg-gray-100 rounded-lg flex-shrink-0"><i class="fa fa-check mr-1"></i>Sudah Masuk</span>';
    } else {
      html += '  <button type="button" onclick="pilihWargaRonda(\'' + esc(w.id) + '\')" ' +
              '    class="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-sm transition flex-shrink-0 cursor-pointer flex items-center gap-1">' +
              '    <i class="fa fa-plus"></i> Pilih' +
              '  </button>';
    }
    html += '</div>';
  });

  container.innerHTML = html;
}

function pilihWargaRonda(idWarga) {
  var w = listWargaDanAnggotaRonda.find(function(item) { return item.id === idWarga; });
  if (!w) return;

  var currentEditingId = safeVal('form-ronda-id');
  var ikutKelompokLain = [];
  (dataKelompokRondaRaw || []).forEach(function(k) {
    if (k.id !== currentEditingId) {
      var ada = (k.anggota || []).some(function(a) {
        var aId = typeof a === 'object' ? a.id : '';
        var aNama = typeof a === 'object' ? (a.nama || a.Nama || '') : String(a);
        return (aId && aId === w.id) || (aNama && aNama.trim().toLowerCase() === String(w.nama || '').trim().toLowerCase());
      });
      if (ada) ikutKelompokLain.push(k.nama_kelompok);
    }
  });

  if (modePilihWargaRonda === 'koordinator') {
    safeVal('form-ronda-koordinator', w.nama || '');
    if (w.no_telp) safeVal('form-ronda-telp', w.no_telp);

    // Ketentuan: Koordinator kelompok otomatis masuk dalam daftar anggota ronda
    var existingIdx = listAnggotaKelompokSedangDiedit.findIndex(function(item) {
      return item.id === w.id || (item.nama && item.nama.toLowerCase() === (w.nama || '').toLowerCase());
    });

    if (existingIdx !== -1) {
      listAnggotaKelompokSedangDiedit[existingIdx].tipe = 'Koordinator';
      listAnggotaKelompokSedangDiedit[existingIdx].is_koordinator = true;
      if (w.no_telp) listAnggotaKelompokSedangDiedit[existingIdx].no_telp = w.no_telp;
    } else {
      listAnggotaKelompokSedangDiedit.unshift({
        id: w.id,
        id_kk: w.id_kk || '',
        nama: w.nama || '',
        nik: w.nik || '',
        tipe: 'Koordinator',
        is_koordinator: true,
        no_rumah: w.no_rumah || '',
        alamat: w.alamat || '',
        nama_kk: w.nama_kk || '',
        no_telp: w.no_telp || ''
      });
    }

    renderAnggotaRondaTerpilih();
    closeModal('modal-cari-warga-ronda');

    if (ikutKelompokLain.length > 0) {
      showToast('Koordinator terpilih: ' + w.nama + ' (otomatis masuk ke daftar anggota). Beliau juga terdaftar di ' + ikutKelompokLain.join(', '), 'info');
    } else {
      showToast('Koordinator terpilih: ' + w.nama + ' (otomatis masuk ke daftar anggota kelompok)', 'success');
    }
  } else {
    // Mode Anggota: Tambahkan ke list anggota kelompok
    var exists = listAnggotaKelompokSedangDiedit.some(function(item) {
      return item.id === w.id || (item.nama && item.nama.toLowerCase() === (w.nama || '').toLowerCase());
    });
    if (exists) {
      showToast('Warga tersebut sudah ada di kelompok ini', 'warning');
      return;
    }

    var isCurrentKoord = (w.nama && safeVal('form-ronda-koordinator') && w.nama.toLowerCase() === safeVal('form-ronda-koordinator').toLowerCase());

    listAnggotaKelompokSedangDiedit.push({
      id: w.id,
      id_kk: w.id_kk || '',
      nama: w.nama || '',
      nik: w.nik || '',
      tipe: isCurrentKoord ? 'Koordinator' : (w.tipe || 'Warga'),
      is_koordinator: isCurrentKoord,
      no_rumah: w.no_rumah || '',
      alamat: w.alamat || '',
      nama_kk: w.nama_kk || '',
      no_telp: w.no_telp || ''
    });

    renderAnggotaRondaTerpilih();
    filterCariWargaRonda(); // Refresh tombol

    if (ikutKelompokLain.length > 0) {
      showToast('Informasi: ' + w.nama + ' telah terdaftar di ' + ikutKelompokLain.join(', ') + ', dan kini ditambahkan juga ke kelompok ini.', 'info');
    } else {
      showToast(w.nama + ' ditambahkan ke anggota kelompok ronda', 'success');
    }
  }
}

function simpanKelompokRonda(e) {
  e.preventDefault();
  var btn = document.getElementById('btn-save-kelompok-ronda');

  var payload = {
    id: safeVal('form-ronda-id'),
    nama_kelompok: safeVal('form-ronda-nama'),
    koordinator: safeVal('form-ronda-koordinator'),
    telp_koordinator: safeVal('form-ronda-telp'),
    keterangan: safeVal('form-ronda-keterangan'),
    anggota: listAnggotaKelompokSedangDiedit
  };

  // Pastikan koordinator otomatis masuk anggota jika diisi
  var koordName = String(payload.koordinator || '').trim();
  if (koordName) {
    var inList = payload.anggota.some(function(a) {
      var aNama = typeof a === 'object' ? String(a.nama || a.Nama || '').trim() : String(a).trim();
      return aNama.toLowerCase() === koordName.toLowerCase();
    });
    if (!inList) {
      payload.anggota.unshift({
        id: 'koord_' + new Date().getTime(),
        nama: koordName,
        tipe: 'Koordinator',
        is_koordinator: true,
        no_telp: payload.telp_koordinator || ''
      });
    }
  }

  function doSaveKelompok() {
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Menyimpan...'; }
    google.script.run
      .withSuccessHandler(function(res) {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Kelompok Ronda'; }
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            closeModal('modal-kelompok-ronda');
            loadKelompokRondaList();
          }
        } catch(e){
          closeModal('modal-kelompok-ronda');
          loadKelompokRondaList();
        }
      })
      .withFailureHandler(function(err) {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Kelompok Ronda'; }
        showToast(err.message, 'error');
      })
      .saveRondaKelompok(payload);
  }

  // Jika edit dan pengguna bukan Approver (Seksi Keamanan), gunakan alur persetujuan Ketua RT
  if (payload.id && typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'ronda',
      tipeAksi: 'Edit',
      idData: payload.id,
      judulData: 'Kelompok Ronda ' + payload.nama_kelompok,
      dataBaru: payload,
      onDirectExecute: doSaveKelompok
    });
    return;
  }

  doSaveKelompok();
}

function hapusKelompokRonda(id, nama) {
  // Validasi: Cek apakah kelompok masih memiliki jadwal ronda yang belum dilaksanakan
  var now = new Date();
  var pad = function(n) { return (n < 10 ? '0' : '') + n; };
  var todayISO = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());

  var unexecuted = (dataJadwalRondaRaw || []).filter(function(j) {
    if (j.id_kelompok === id || (nama && j.nama_kelompok && j.nama_kelompok.toLowerCase() === nama.toLowerCase())) {
      var tglISO = j.tanggal;
      if (tglISO && tglISO.indexOf('/') !== -1) {
        var p = tglISO.split('/');
        if (p.length === 3) tglISO = p[2] + '-' + pad(parseInt(p[1], 10)) + '-' + pad(parseInt(p[0], 10));
      }
      return tglISO >= todayISO;
    }
    return false;
  });

  if (unexecuted.length > 0) {
    var tglList = unexecuted.map(function(u) { return u.tanggal; }).join(', ');
    showToast('Kelompok "' + nama + '" tidak bisa dihapus karena masih memiliki ' + unexecuted.length + ' jadwal ronda yang belum dilaksanakan (Tanggal: ' + tglList + '). Harap hapus jadwal ronda tersebut terlebih dahulu.', 'warning');
    return;
  }

  function doDeleteKelompok() {
    confirmDelete('Hapus kelompok ronda ' + nama + '?', function() {
      google.script.run
        .withSuccessHandler(function(res) {
          try {
            var r = (typeof res === 'string') ? JSON.parse(res) : res;
            showToast(r.message, r.success ? 'success' : 'error');
            if (r.success) loadKelompokRondaList();
          } catch(e){}
        })
        .withFailureHandler(function(err) {
          showToast('Gagal menghapus: ' + err.message, 'error');
        })
        .deleteRondaKelompok(id);
    });
  }

  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'ronda',
      tipeAksi: 'Hapus',
      idData: id,
      judulData: 'Kelompok Ronda ' + nama,
      onDirectExecute: doDeleteKelompok
    });
    return;
  }

  doDeleteKelompok();
}

// ── 3. PRESENSI KEHADIRAN RONDA ─────────────────────────────
function populateKelompokDropdownPresensi() {
  var sel = document.getElementById('form-presensi-kelompok');
  if (!sel) return;

  sel.innerHTML = '<option value="">-- Pilih Kelompok Ronda --</option>' +
    dataKelompokRondaRaw.map(function(k) {
      return '<option value="' + k.id + '">' + k.nama_kelompok + ' (Hari ' + k.hari + ' - ' + (k.anggota || []).length + ' Org)</option>';
    }).join('');
}

function bukaPresensiKhususKelompok(idKelompok) {
  openModalCatatPresensiRonda();
  safeVal('form-presensi-kelompok', idKelompok);
  onKelompokPresensiChanged();
}

function openModalCatatPresensiRonda() {
  populateKelompokDropdownPresensi();
  safeVal('form-presensi-tanggal', todayStringForInput());
  safeVal('form-presensi-catatan', '');
  document.getElementById('tbody-presensi-anggota').innerHTML = '<tr><td colspan="4" class="text-center py-6 text-gray-400">Pilih kelompok ronda di atas untuk memuat daftar anggota.</td></tr>';
  safeText('presensi-summary-counts', 'Hadir: 0 | Izin: 0 | Alpa: 0');
  openModal('modal-presensi-ronda');
}

function todayStringForInput() {
  var d = new Date();
  var month = '' + (d.getMonth() + 1), day = '' + d.getDate(), year = d.getFullYear();
  if (month.length < 2) month = '0' + month;
  if (day.length < 2) day = '0' + day;
  return [year, month, day].join('-');
}

function onKelompokPresensiChanged() {
  var sel = document.getElementById('form-presensi-kelompok');
  var tbody = document.getElementById('tbody-presensi-anggota');
  if (!sel || !tbody) return;

  var idKel = sel.value;
  var k = dataKelompokRondaRaw.find(function(item) { return item.id === idKel; });
  if (!k || !k.anggota || k.anggota.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-gray-400">Kelompok ini belum memiliki anggota. Silakan isi anggota di menu Kelompok Ronda.</td></tr>';
    safeText('presensi-summary-counts', 'Hadir: 0 | Izin: 0 | Alpa: 0');
    return;
  }

  var html = k.anggota.map(function(a, idx) {
    return '<tr data-warga-id="' + (a.id || '') + '" data-nama="' + (a.nama || '') + '" data-tipe="' + (a.tipe || '') + '" class="hover:bg-teal-50/20">' +
      '<td class="py-2 px-3 font-bold text-gray-800">' + (a.nama || '-') + '</td>' +
      '<td class="py-2 px-3 text-gray-500">' + (a.tipe || 'Warga') + (a.no_rumah ? (' (' + a.no_rumah + ')') : '') + '</td>' +
      '<td class="py-2 px-3 text-center">' +
      '  <div class="inline-flex rounded-lg border border-gray-300 p-0.5 bg-gray-50 text-[11px] font-semibold">' +
      '    <label class="px-2 py-1 rounded cursor-pointer hover:bg-white flex items-center gap-1 text-emerald-700">' +
      '      <input type="radio" name="status_hadir_' + idx + '" value="Hadir" checked onchange="hitungSummaryPresensiModal()"> Hadir' +
      '    </label>' +
      '    <label class="px-2 py-1 rounded cursor-pointer hover:bg-white flex items-center gap-1 text-amber-700">' +
      '      <input type="radio" name="status_hadir_' + idx + '" value="Izin" onchange="hitungSummaryPresensiModal()"> Izin' +
      '    </label>' +
      '    <label class="px-2 py-1 rounded cursor-pointer hover:bg-white flex items-center gap-1 text-rose-700">' +
      '      <input type="radio" name="status_hadir_' + idx + '" value="Alpa" onchange="hitungSummaryPresensiModal()"> Alpa' +
      '    </label>' +
      '  </div>' +
      '</td>' +
      '<td class="py-2 px-3">' +
      '  <input type="text" placeholder="Jam tiba / catatan..." class="input-ket-presensi border border-gray-200 rounded px-2 py-1 text-xs w-full">' +
      '</td>' +
      '</tr>';
  }).join('');

  tbody.innerHTML = html;
  hitungSummaryPresensiModal();
}

function hitungSummaryPresensiModal() {
  var tbody = document.getElementById('tbody-presensi-anggota');
  if (!tbody) return;

  var rows = tbody.querySelectorAll('tr');
  var h = 0, i = 0, a = 0;
  rows.forEach(function(r) {
    var checked = r.querySelector('input[type="radio"]:checked');
    if (checked) {
      if (checked.value === 'Hadir') h++;
      else if (checked.value === 'Izin') i++;
      else if (checked.value === 'Alpa') a++;
    }
  });

  safeText('presensi-summary-counts', 'Hadir: ' + h + ' | Izin: ' + i + ' | Alpa: ' + a);
}

function simpanPresensiRonda(e) {
  e.preventDefault();
  var sel = document.getElementById('form-presensi-kelompok');
  var idKel = sel ? sel.value : '';
  if (!idKel) { showToast('Pilih kelompok ronda terlebih dahulu', 'warning'); return; }

  var k = dataKelompokRondaRaw.find(function(item) { return item.id === idKel; });
  var namaKel = k ? k.nama_kelompok : '';

  var tbody = document.getElementById('tbody-presensi-anggota');
  var rows = tbody ? tbody.querySelectorAll('tr') : [];
  if (rows.length === 0) { showToast('Tidak ada anggota yang dipresensi', 'warning'); return; }

  var details = [];
  var h = 0, iz = 0, al = 0;

  rows.forEach(function(r) {
    var idWarga = r.getAttribute('data-warga-id') || '';
    var nama = r.getAttribute('data-nama') || '';
    var tipe = r.getAttribute('data-tipe') || '';
    var checked = r.querySelector('input[type="radio"]:checked');
    var status = checked ? checked.value : 'Hadir';
    var ket = r.querySelector('.input-ket-presensi')?.value || '';

    if (status === 'Hadir') h++;
    else if (status === 'Izin') iz++;
    else if (status === 'Alpa') al++;

    details.push({
      id: idWarga,
      nama: nama,
      tipe: tipe,
      status: status,
      keterangan: ket
    });
  });

  var btn = document.getElementById('btn-save-presensi-ronda');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Menyimpan...'; }

  var payload = {
    id_kelompok: idKel,
    nama_kelompok: namaKel,
    tanggal: safeVal('form-presensi-tanggal'),
    hadir_count: h,
    izin_count: iz,
    alpa_count: al,
    detail: details,
    catatan: safeVal('form-presensi-catatan')
  };

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Catatan Kehadiran'; }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-presensi-ronda');
          loadPresensiRondaList();
        }
      } catch(e){
        closeModal('modal-presensi-ronda');
        loadPresensiRondaList();
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Catatan Kehadiran'; }
      showToast(err.message, 'error');
    })
    .saveRondaPresensi(payload);
}

function loadPresensiRondaList() {
  var tbody = document.getElementById('tbody-ronda-presensi');
  if (tbody) tbody.innerHTML = '<tr><td colspan="9" class="text-center py-8"><div class="spinner"></div><p class="text-xs text-gray-400 mt-2">Memuat riwayat presensi...</p></td></tr>';

  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success) {
            dataPresensiRondaRaw = r.data || [];
            safeText('stat-ronda-total-presensi', dataPresensiRondaRaw.length);
            renderPresensiRondaTable(dataPresensiRondaRaw);
          } else {
            showPresensiEmpty('Gagal memuat: ' + (r ? r.message : 'Unknown error'));
          }
        } catch(e) {
          showPresensiEmpty('Format data tidak sesuai');
        }
      })
      .withFailureHandler(function(err) {
        showPresensiEmpty(err.message);
      })
      .getAllRondaPresensi();
  }
}

function showPresensiEmpty(msg) {
  var tbody = document.getElementById('tbody-ronda-presensi');
  if (tbody) tbody.innerHTML = '<tr><td colspan="9" class="text-center py-8 text-gray-400 text-xs">' + (msg || 'Belum ada riwayat presensi ronda tersimpan.') + '</td></tr>';
}

function renderPresensiRondaTable(list) {
  var tbody = document.getElementById('tbody-ronda-presensi');
  if (!tbody) return;

  if (!list || list.length === 0) {
    showPresensiEmpty('Belum ada catatan kehadiran ronda');
    return;
  }

  function esc(s) { return String(s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;'); }

  var canManage = window.canUserManageModule ? window.canUserManageModule('ronda') : true;

  var html = list.map(function(item, idx) {
    return '<tr>' +
      '<td class="text-center font-bold text-gray-500">' + (idx + 1) + '</td>' +
      '<td class="font-bold text-gray-800 whitespace-nowrap"><i class="fa fa-calendar-alt text-teal-600 mr-1.5"></i>' + (item.tanggal || '-') + '</td>' +
      '<td class="font-semibold text-gray-700">' + (item.nama_kelompok || '-') + '</td>' +
      '<td class="text-center font-bold text-emerald-600 bg-emerald-50/50">' + (item.hadir_count || 0) + '</td>' +
      '<td class="text-center font-bold text-amber-600 bg-amber-50/50">' + (item.izin_count || 0) + '</td>' +
      '<td class="text-center font-bold text-rose-600 bg-rose-50/50">' + (item.alpa_count || 0) + '</td>' +
      '<td class="text-xs text-gray-600 max-w-xs break-words">' + (item.catatan || '-') + '</td>' +
      '<td class="text-xs text-gray-500 whitespace-nowrap">' + (item.petugas || '-') + '</td>' +
      (canManage ? ('<td class="text-center">' +
      '  <button type="button" onclick="hapusPresensiRonda(\'' + esc(item.id) + '\')" class="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer" title="Hapus Catatan"><i class="fa fa-trash"></i></button>' +
      '</td>') : '<td class="text-center text-gray-400 text-xs">-</td>') +
      '</tr>';
  }).join('');

  tbody.innerHTML = html;
}

function hapusPresensiRonda(id) {
  confirmDelete('Hapus rekaman presensi ronda ini?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) loadPresensiRondaList();
        } catch(e){}
      })
      .deleteRondaPresensi(id);
  });
}

// ── 4. CETAK PDF JADWAL & BLANGKO PRESENSI RONDA ─────────────
function cetakJadwalRondaPDF() {
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          renderLembarJadwalPDF(r.data);
          openModal('modal-pdf-jadwal-ronda');
        } else {
          showToast(r.message, 'error');
        }
      } catch(e){ showToast('Gagal memproses pratinjau jadwal', 'error'); }
    })
    .exportJadwalRondaPDF();
}

function renderLembarJadwalPDF(data) {
  var cfg = data.config || {};
  safeText('pdf-ronda-rt', cfg.nama_rt || '10');
  safeText('pdf-ronda-rw', cfg.nama_rw || '06');
  safeText('pdf-ronda-kelurahan', (cfg.kelurahan || 'Desa Kalinegoro').toUpperCase());
  safeText('pdf-ronda-kecamatan', (cfg.kecamatan || 'Kecamatan Mertoyudan').toUpperCase());
  safeText('pdf-ronda-kota', (cfg.kota || 'Kabupaten Magelang').toUpperCase());
  safeText('pdf-ronda-provinsi', (cfg.provinsi || 'Jawa Tengah').toUpperCase());
  safeText('pdf-ronda-kodepos', cfg.kode_pos || '56172');
  safeText('pdf-ronda-nama-ketua', cfg.ketua_rt || 'Ketua RT');
  safeText('pdf-ronda-tgl-cetak', cfg.tanggal_cetak || todayString());

  var container = document.getElementById('pdf-tabel-jadwal-kelompok');
  if (!container) return;

  var kelompok = data.kelompok || [];
  var jadwal = data.jadwal || [];

  var html = '<div class="space-y-6">';

  // BAGIAN 1: DAFTAR KELOMPOK RONDA & PERSONEL
  html += '<div>' +
    '<h4 class="font-bold text-xs uppercase tracking-wider text-gray-800 mb-2 border-b border-gray-400 pb-1">I. DAFTAR KELOMPOK RONDA & SUSUNAN ANGGOTA</h4>' +
    '<table class="w-full text-xs border-collapse border border-gray-400 mb-3">' +
    '<thead class="bg-gray-100 text-gray-800 font-bold uppercase">' +
    '  <tr>' +
    '    <th class="border border-gray-400 py-1.5 px-2 text-center w-8">NO</th>' +
    '    <th class="border border-gray-400 py-1.5 px-3 text-left w-36">NAMA KELOMPOK</th>' +
    '    <th class="border border-gray-400 py-1.5 px-3 text-left w-40">KOORDINATOR</th>' +
    '    <th class="border border-gray-400 py-1.5 px-3 text-left">ANGGOTA KELOMPOK / PERSONEL</th>' +
    '  </tr>' +
    '</thead>' +
    '<tbody>';

  if (kelompok.length === 0) {
    html += '<tr><td colspan="4" class="border border-gray-300 py-3 text-center text-gray-400 italic">Belum ada kelompok ronda terdaftar</td></tr>';
  } else {
    kelompok.forEach(function(k, idx) {
      var anggota = k.anggota || [];
      var anggotaTeks = '';
      if (anggota.length === 0) {
        anggotaTeks = '<span class="text-gray-400 italic">Belum ada anggota</span>';
      } else {
        anggotaTeks = anggota.map(function(a, aIdx) {
          return (aIdx + 1) + '. ' + a.nama + (a.no_rumah ? (' (' + a.no_rumah + ')') : '');
        }).join(' &nbsp;&bull;&nbsp; ');
      }

      html += '<tr class="border-b border-gray-300">' +
        '<td class="border border-gray-300 py-1.5 px-2 text-center font-bold">' + (idx + 1) + '</td>' +
        '<td class="border border-gray-300 py-1.5 px-3 font-bold text-gray-800">' + k.nama_kelompok + '</td>' +
        '<td class="border border-gray-300 py-1.5 px-3">' +
        '  <div class="font-semibold">' + (k.koordinator || '-') + '</div>' +
        (k.telp_koordinator ? ('<div class="text-[10px] text-gray-500 font-mono">' + k.telp_koordinator + '</div>') : '') +
        '</td>' +
        '<td class="border border-gray-300 py-1.5 px-3 text-justify leading-relaxed">' + anggotaTeks + '</td>' +
        '</tr>';
    });
  }
  html += '</tbody></table></div>';

  // BAGIAN 2: JADWAL PELAKSANAAN RONDA
  if (jadwal.length > 0) {
    html += '<div class="pt-2">' +
      '<h4 class="font-bold text-xs uppercase tracking-wider text-gray-800 mb-2 border-b border-gray-400 pb-1">II. JADWAL PENUGASAN PELAKSANAAN SISKAMLING</h4>' +
      '<table class="w-full text-xs border-collapse border border-gray-400 mb-3">' +
      '<thead class="bg-gray-100 text-gray-800 font-bold uppercase">' +
      '  <tr>' +
      '    <th class="border border-gray-400 py-1.5 px-2 text-center w-8">NO</th>' +
      '    <th class="border border-gray-400 py-1.5 px-3 text-left w-24">TANGGAL</th>' +
      '    <th class="border border-gray-400 py-1.5 px-3 text-left w-20">HARI</th>' +
      '    <th class="border border-gray-400 py-1.5 px-3 text-left w-36">KELOMPOK BERTUGAS</th>' +
      '    <th class="border border-gray-400 py-1.5 px-3 text-left">KOORDINATOR</th>' +
      '  </tr>' +
      '</thead>' +
      '<tbody>';

    jadwal.forEach(function(j, jIdx) {
      html += '<tr class="border-b border-gray-300">' +
        '<td class="border border-gray-300 py-1.5 px-2 text-center font-bold">' + (jIdx + 1) + '</td>' +
        '<td class="border border-gray-300 py-1.5 px-3 font-semibold">' + j.tanggal + '</td>' +
        '<td class="border border-gray-300 py-1.5 px-3 font-bold">' + j.hari + '</td>' +
        '<td class="border border-gray-300 py-1.5 px-3 font-bold text-gray-800">' + j.nama_kelompok + '</td>' +
        '<td class="border border-gray-300 py-1.5 px-3">' + (j.koordinator || '-') + (j.telp_koordinator ? (' (' + j.telp_koordinator + ')') : '') + '</td>' +
        '</tr>';
    });
    html += '</tbody></table></div>';
  }

  html += '</div>';
  container.innerHTML = html;
}

function cetakBlangkoPresensiRondaPDF() {
  cetakJadwalRondaPDF();
}