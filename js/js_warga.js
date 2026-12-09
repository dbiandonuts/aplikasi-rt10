// -- Universal Modal Helpers ---------------------------------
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

// â”€â”€ State â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
var _kkData      = [];
var _anggotaData = [];
var _wargaList   = [];
var _wargaIniting = false;

// â”€â”€ Init page (dengan debounce guard) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function initWargaPage() {
  if (_wargaIniting) return;
  _wargaIniting = true;
  setTimeout(function() { _wargaIniting = false; }, 800);

  try {
    var canManage = window.canUserManageModule ? window.canUserManageModule('warga') : true;
    var tb = document.getElementById('warga-action-toolbar');
    if (tb) tb.style.display = canManage ? '' : 'none';
  } catch(e) {}

  // 1x Server call untuk muat KK + Statistik + Dropdown sekaligus
  loadWargaPageData();
}

// â”€â”€ Tab switching â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function switchWargaTab(tab) {
  var tabKK      = document.getElementById('tab-kk');
  var tabAnggota = document.getElementById('tab-anggota');
  var btnKK      = document.getElementById('tab-btn-kk');
  var btnAnggota = document.getElementById('tab-btn-anggota');

  if (tab === 'kk') {
    if (tabKK)      tabKK.classList.remove('hidden');
    if (tabAnggota) tabAnggota.classList.add('hidden');

    if (btnKK) {
      btnKK.classList.add('active');
      btnKK.classList.remove('text-gray-500','border-transparent');
    }
    if (btnAnggota) {
      btnAnggota.classList.remove('active');
      btnAnggota.classList.add('text-gray-500','border-transparent');
    }
  } else {
    if (tabKK)      tabKK.classList.add('hidden');
    if (tabAnggota) tabAnggota.classList.remove('hidden');

    if (btnAnggota) {
      btnAnggota.classList.add('active');
      btnAnggota.classList.remove('text-gray-500','border-transparent');
    }
    if (btnKK) {
      btnKK.classList.remove('active');
      btnKK.classList.add('text-gray-500','border-transparent');
    }

    // Otomatis muat anggota saat tab Anggota Keluarga dibuka
    var sel = document.getElementById('anggota-filter-kk');
    var curVal = (sel && sel.value) ? sel.value : 'ALL';
    loadAnggota(curVal);
  }
}

// â”€â”€ Update Kartu Statistik KPI â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function applyWargaStats(d) {
  if (!d) return;
  var elAktif  = document.getElementById('stat-kk-aktif');
  var elPindah = document.getElementById('stat-kk-pindah');
  var elAngg   = document.getElementById('stat-total-anggota');
  var elHidup  = document.getElementById('stat-anggota-hidup');
  if (elAktif)  elAktif.textContent  = (d.totalKKAktif     !== undefined) ? d.totalKKAktif     : 0;
  if (elPindah) elPindah.textContent = (d.totalKKPindah    !== undefined) ? d.totalKKPindah    : 0;
  if (elAngg)   elAngg.textContent   = (d.totalAnggota     !== undefined) ? d.totalAnggota     : 0;
  if (elHidup)  elHidup.textContent  = (d.totalAnggotaHidup!== undefined) ? d.totalAnggotaHidup: 0;
}

// â”€â”€ Populate Dropdown KK di Filter Tab Anggota â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function populateWargaDropdown(list) {
  if (!list || !Array.isArray(list)) return;
  _wargaList = list;
  var sel = document.getElementById('anggota-filter-kk');
  if (sel) {
    var currentVal = sel.value || 'ALL';
    sel.innerHTML = '<option value="ALL">Semua Kepala Keluarga (Semua KK)</option>';
    list.forEach(function(kk) {
      var opt = document.createElement('option');
      opt.value = kk['ID_KK'];
      opt.textContent = '[' + (kk['No_Urut'] || '-') + '] ' + (kk['Nama_Kepala'] || '-');
      sel.appendChild(opt);
    });
    sel.value = currentVal;
  }
}

// â”€â”€ LOAD WARGA LENGKAP (Super Cepat 1x Roundtrip + SWR Cache) â”€â”€
function loadWargaPageData(forceFresh) {
  var tbody = document.getElementById('table-kk-body');
  var cachedBundle = null;

  if (!forceFresh) {
    try {
      var raw = sessionStorage.getItem('RT_CACHE_WARGA_PAGE');
      if (raw) cachedBundle = JSON.parse(raw);
    } catch(e) {}
  }

  // Tampilkan data instan 0ms jika cache tersedia
  if (cachedBundle && cachedBundle.kkList && Array.isArray(cachedBundle.kkList) && cachedBundle.kkList.length > 0) {
    _kkData = cachedBundle.kkList;
    applyWargaStats(cachedBundle.stats);
    populateWargaDropdown(_kkData);
    renderKKTable(_kkData);
  } else if (tbody) {
    tbody.innerHTML =
      '<tr><td colspan="8" class="text-center py-10 text-gray-400">' +
      '<i class="fa-solid fa-spinner fa-spin text-2xl mb-2 block text-teal-600"></i>Memuat data KK...</td></tr>';
  }

  // Fallback timeout toleransi koneksi lambat
  var safetyTimeout = setTimeout(function() {
    if (_kkData && _kkData.length > 0) return; // Sudah tampil via cache
    if (tbody && tbody.innerHTML.indexOf('fa-spinner') !== -1) {
      tbody.innerHTML =
        '<tr><td colspan="8" class="text-center py-8 text-amber-600">' +
        '<i class="fa-solid fa-clock-rotate-left text-2xl mb-2 block text-amber-500"></i>' +
        'Waktu muat data membutuhkan waktu lebih lama.<br>' +
        '<button type="button" onclick="loadWargaPageData(true)" class="mt-3 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-lg shadow-sm cursor-pointer">' +
        '<i class="fa-solid fa-rotate-right mr-1"></i> Muat Ulang Data</button>' +
        '</td></tr>';
    }
  }, 12000);

  google.script.run
    .withSuccessHandler(function(res) {
      clearTimeout(safetyTimeout);
      var r = (typeof res === 'string') ? JSON.parse(res) : res;
      if (r && r.success && r.data) {
        var kkList = r.data.kkList || (Array.isArray(r.data) ? r.data : []);
        var stats = r.data.stats || null;

        _kkData = kkList;
        try {
          sessionStorage.setItem('RT_CACHE_WARGA_PAGE', JSON.stringify({ kkList: kkList, stats: stats }));
          sessionStorage.setItem('RT_CACHE_KK', JSON.stringify(kkList));
          if (stats) sessionStorage.setItem('RT_CACHE_STATS_WARGA', JSON.stringify(stats));
        } catch(e) {}

        applyWargaStats(stats);
        populateWargaDropdown(kkList);
        renderKKTable(_kkData);
      } else {
        if (!_kkData || _kkData.length === 0) {
          if (tbody) {
            tbody.innerHTML =
              '<tr><td colspan="8" class="text-center py-8 text-rose-500">' +
              '<i class="fa-solid fa-triangle-exclamation text-2xl mb-2 block text-rose-400"></i>' +
              esc(r ? r.message : 'Gagal memuat data warga') + '<br>' +
              '<button type="button" onclick="loadWargaPageData(true)" class="mt-3 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg border border-rose-200 cursor-pointer">' +
              '<i class="fa-solid fa-rotate-right mr-1"></i> Coba Lagi</button>' +
              '</td></tr>';
          }
          showToast(r ? r.message : 'Gagal memuat data warga', 'error');
        }
      }
    })
    .withFailureHandler(function(err) {
      clearTimeout(safetyTimeout);
      console.error('getWargaPageData error:', err);
      if (!_kkData || _kkData.length === 0) {
        if (tbody) {
          tbody.innerHTML =
            '<tr><td colspan="8" class="text-center py-8 text-rose-500">' +
            '<i class="fa-solid fa-triangle-exclamation text-2xl mb-2 block text-rose-400"></i>' +
            'Gagal terhubung ke server: ' + esc(err && err.message ? err.message : err) + '<br>' +
            '<button type="button" onclick="loadWargaPageData(true)" class="mt-3 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold rounded-lg border border-rose-200 cursor-pointer">' +
            '<i class="fa-solid fa-rotate-right mr-1"></i> Coba Lagi</button>' +
            '</td></tr>';
        }
        showToast('Gagal memuat data warga: ' + (err && err.message ? err.message : err), 'error');
      }
    })
    .getWargaPageData();
}

// Alias untuk kompatibilitas fungsi lama
function loadAllKK(forceFresh) { loadWargaPageData(forceFresh); }
function loadWargaStats() { /* Di-handle bersamaan oleh loadWargaPageData */ }
function loadWargaList() { /* Di-handle bersamaan oleh loadWargaPageData */ }

function renderKKTable(data) {
  var tbody = document.getElementById('table-kk-body');
  if (!tbody) return;

  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-10 text-gray-400">' +
      '<i class="fa-solid fa-inbox text-3xl mb-2 block"></i>Belum ada data KK</td></tr>';
    var countEl = document.getElementById('kk-count');
    if (countEl) countEl.textContent = '';
    return;
  }

  var html = '';
  data.forEach(function(kk, i) {
    var badgeStatus = statusBadge(kk['Status']);

    var stRumah = kk['Status_Rumah'] || 'Tetap';
    var badgeRumah = stRumah === 'Sewa'
      ? '<span class="text-[10px] font-medium text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full">Sewa</span>'
      : (stRumah === 'Lainnya'
          ? '<span class="text-[10px] font-medium text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded-full">Lainnya</span>'
          : '<span class="text-[10px] font-medium text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded-full">Tetap</span>');

    var badgeIuran = '';
    var biVal = String(kk['Bebas_Iuran'] || '').trim();
    if (biVal === 'Ya' || biVal.toLowerCase() === 'bebas') {
      badgeIuran = '<span class="text-[10px] font-bold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">Bebas Iuran</span>';
    } else if (biVal === 'Janda' || biVal.toLowerCase().indexOf('janda') !== -1) {
      badgeIuran = '<span class="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">Tarif Khusus (Janda)</span>';
    }

    var canViewKK = window.canViewFullIdentity ? window.canViewFullIdentity(kk['ID_KK'], kk['No_KK'], kk['NIK_Kepala']) : true;
    var displayNIK = window.maskIdentity ? window.maskIdentity(kk['NIK_Kepala'], canViewKK) : (kk['NIK_Kepala'] || '-');

    var rawKKTelp = (kk['No_Telp'] !== null && kk['No_Telp'] !== undefined) ? String(kk['No_Telp']).trim() : '';
    var cleanKKTelp = rawKKTelp.replace(/\D/g, '');
    var kkTelpHtml = cleanKKTelp
      ? '<a href="https://wa.me/' + cleanKKTelp + '" target="_blank" class="text-emerald-700 hover:underline inline-flex items-center gap-1 font-medium text-xs"><i class="fa-brands fa-whatsapp text-emerald-600"></i> ' + esc(rawKKTelp) + '</a>'
      : '<span class="text-gray-400 text-xs">-</span>';

    html += '<tr class="hover:bg-gray-50 transition">';
    html += '<td class="px-3 py-3"><div class="font-semibold text-gray-800 flex items-center gap-1.5 flex-wrap">' + esc(kk['Nama_Kepala']) +
            badgeIuran + '</div>' +
            '<div class="text-xs text-gray-400 font-mono mt-0.5">NIK: ' + esc(displayNIK) + '</div></td>';
    html += '<td class="px-3 py-3"><div class="text-xs font-medium text-gray-800 flex items-center gap-1.5 flex-wrap">' + esc(kk['No_Rumah'] || '-') + ' ' + badgeRumah + '</div>' +
            '<div class="mt-0.5">' + kkTelpHtml + '</div></td>';
    html += '<td class="px-3 py-3 text-center">' +
            '<span class="inline-flex items-center gap-1 text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">' +
            '<i class="fa-solid fa-users text-xs"></i> ' + (kk['Jumlah_Anggota'] || 0) + '</span></td>';
    html += '<td class="px-3 py-3 text-center">' + badgeStatus + '</td>';
    html += '<td class="px-3 py-3">';
    html += '<div class="flex items-center justify-center gap-1">';
    html += '<button type="button" title="Detail KK" onclick="showDetailKK(\'' + kk['ID_KK'] + '\')" class="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg transition cursor-pointer"><i class="fa-solid fa-eye text-xs"></i></button>';
    html += '<button type="button" title="Lihat Anggota Keluarga" onclick="goToAnggota(\'' + kk['ID_KK'] + '\',\'' + esc(kk['Nama_Kepala']) + '\')" class="p-1.5 text-teal-600 hover:bg-teal-50 rounded-lg transition cursor-pointer"><i class="fa-solid fa-people-group text-xs"></i></button>';
    html += '<button type="button" title="Cetak Kartu Keluarga (PDF)" onclick="cetakKKPDF(\'' + kk['ID_KK'] + '\')" class="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"><i class="fa-solid fa-file-pdf text-xs"></i></button>';
    if (typeof hasAccess === 'function' ? hasAccess('warga', 'edit') : true) {
      html += '<button type="button" title="Edit KK" onclick="editKK(\'' + kk['ID_KK'] + '\')" class="p-1.5 text-amber-500 hover:bg-amber-50 rounded-lg transition cursor-pointer"><i class="fa-solid fa-pen text-xs"></i></button>';
    }
    if (typeof hasAccess === 'function' ? hasAccess('warga', 'delete') : true) {
      html += '<button type="button" title="Hapus KK" onclick="hapusKK(\'' + kk['ID_KK'] + '\',\'' + esc(kk['Nama_Kepala']) + '\')" class="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition cursor-pointer"><i class="fa-solid fa-trash text-xs"></i></button>';
    }
    html += '</div></td></tr>';
  });

  tbody.innerHTML = html;
  var countEl = document.getElementById('kk-count');
  if (countEl) countEl.textContent = 'Menampilkan ' + data.length + ' KK';
}

function filterKKTable() {
  var q       = (document.getElementById('kk-search') ? document.getElementById('kk-search').value : '').toLowerCase();
  var status  = document.getElementById('kk-filter-status') ? document.getElementById('kk-filter-status').value : '';
  var stRumah = document.getElementById('kk-filter-rumah') ? document.getElementById('kk-filter-rumah').value : '';

  var filtered = _kkData.filter(function(kk) {
    var matchQ = !q ||
      (kk['Nama_Kepala'] && kk['Nama_Kepala'].toLowerCase().includes(q)) ||
      (kk['NIK_Kepala']  && kk['NIK_Kepala'].toLowerCase().includes(q)) ||
      (kk['No_Rumah']    && kk['No_Rumah'].toLowerCase().includes(q)) ||
      (kk['Alamat']      && kk['Alamat'].toLowerCase().includes(q));
    var matchS = !status || kk['Status'] === status;
    var matchR = !stRumah || kk['Status_Rumah'] === stRumah;
    return matchQ && matchS && matchR;
  });
  renderKKTable(filtered);
}

// -- DETAIL KK -----------------------------------------------
var _currentDetailIdKK = '';

function showDetailKK(idKK) {
  _currentDetailIdKK = idKK;
  openModal('modal-detail-kk');
  var detailContent = document.getElementById('detail-kk-content');
  if (detailContent) {
    detailContent.innerHTML = '<div class="text-center py-6 text-gray-400"><i class="fa-solid fa-spinner fa-spin text-2xl"></i></div>';
  }

  google.script.run
    .withSuccessHandler(function(res) {
      var r = JSON.parse(res);
      if (!r.success) { showToast(r.message, 'error'); return; }
      var kk = r.data.kk;

      var ttlStr = (kk['Tempat_Lahir'] || '') + (kk['Tanggal_Lahir'] ? (', ' + formatTglIndo(kk['Tanggal_Lahir'])) : '');

      var ketIuran = 'Tidak (Wajib Iuran)';
      var biVal = String(kk['Bebas_Iuran'] || '').trim();
      if (biVal === 'Ya' || biVal.toLowerCase() === 'bebas') {
        ketIuran = 'Ya (Dispensasi Khusus / Bebas Iuran)';
      } else if (biVal === 'Janda' || biVal.toLowerCase().indexOf('janda') !== -1) {
        ketIuran = 'Tarif Khusus (Janda)';
      }

      var canViewKK = window.canViewFullIdentity ? window.canViewFullIdentity(kk['ID_KK'], kk['No_KK'], kk['NIK_Kepala']) : true;
      var rows = [
        ['ID KK',        kk['ID_KK']],
        ['No. KK',       window.maskIdentity ? window.maskIdentity(kk['No_KK'], canViewKK) : kk['No_KK']],
        ['No. Urut',     kk['No_Urut']],
        ['Nama Kepala',  kk['Nama_Kepala']],
        ['NIK Kepala',   window.maskIdentity ? window.maskIdentity(kk['NIK_Kepala'], canViewKK) : kk['NIK_Kepala']],
        ['Tempat/Tgl Lahir', ttlStr],
        ['No. Rumah',    kk['No_Rumah']],
        ['Status Rumah', kk['Status_Rumah']],
        ['Kewajiban Iuran RT', ketIuran],
        ['Alamat RT',    kk['Alamat']],
        ['No. Telp / WA',kk['No_Telp']],
        ['Email',        kk['Email']],
        ['Pekerjaan',    kk['Pekerjaan']],
        ['Status KK',    kk['Status']],
        ['Tgl Masuk',    kk['Tgl_Masuk']],
        ['Tgl Keluar',   kk['Tgl_Keluar']],
        ['Keterangan',   kk['Keterangan']]
      ];

      var html = '<dl class="divide-y divide-gray-100">';
      rows.forEach(function(row) {
        if (!row[1]) return;
        var valHtml = esc(row[1]);
        if (row[0] === 'No. Telp / WA') {
          var cleanD = String(row[1]).replace(/\D/g, '');
          if (cleanD) {
            valHtml = '<a href="https://wa.me/' + cleanD + '" target="_blank" class="text-emerald-700 hover:underline inline-flex items-center gap-1 font-semibold"><i class="fa-brands fa-whatsapp text-emerald-600"></i> ' + esc(row[1]) + '</a>';
          }
        }
        html += '<div class="flex gap-2 py-2.5"><dt class="w-36 flex-shrink-0 text-xs text-gray-500 font-medium">' +
                row[0] + '</dt><dd class="flex-1 text-sm font-semibold text-gray-800">' +
                valHtml + '</dd></div>';
      });
      html += '</dl>';
      if (detailContent) detailContent.innerHTML = html;
    })
    .withFailureHandler(function(e) { showToast(e.message, 'error'); })
    .getWargaById(idKK);
}

// -- HELPER KODE NEGARA & FORMAT TELEPON / WA --------------
var _KODE_NEGARA_LIST = [
  { code: '+62', name: '+62 (Indonesia)', short: 'ID' },
  { code: '+60', name: '+60 (Malaysia)', short: 'MY' },
  { code: '+65', name: '+65 (Singapura)', short: 'SG' },
  { code: '+673', name: '+673 (Brunei)', short: 'BN' },
  { code: '+63', name: '+63 (Filipina)', short: 'PH' },
  { code: '+66', name: '+66 (Thailand)', short: 'TH' },
  { code: '+84', name: '+84 (Vietnam)', short: 'VN' },
  { code: '+81', name: '+81 (Jepang)', short: 'JP' },
  { code: '+82', name: '+82 (Korea Selatan)', short: 'KR' },
  { code: '+966', name: '+966 (Arab Saudi)', short: 'SA' },
  { code: '+886', name: '+886 (Taiwan)', short: 'TW' },
  { code: '+852', name: '+852 (Hong Kong)', short: 'HK' },
  { code: '+61', name: '+61 (Australia)', short: 'AU' },
  { code: '+1', name: '+1 (Amerika / Kanada)', short: 'US' },
  { code: '+44', name: '+44 (Inggris)', short: 'GB' }
];

function formatPhoneToSave(countryCode, rawNumber) {
  if (!rawNumber) return '';
  var clean = String(rawNumber).trim();
  if (!clean) return '';
  if (clean.startsWith('+')) return clean;

  var digits = clean.replace(/\D/g, '');
  if (!digits) return '';

  var cc = (countryCode || '+62').trim();
  var ccDigits = cc.replace(/\D/g, '');

  if (digits.startsWith('0')) {
    digits = digits.replace(/^0+/, '');
  } else if (digits.startsWith(ccDigits)) {
    digits = digits.substring(ccDigits.length);
  }

  return cc + digits;
}

function parseSavedPhone(fullPhone) {
  if (!fullPhone) return { countryCode: '+62', number: '' };
  var raw = String(fullPhone).trim();
  if (!raw) return { countryCode: '+62', number: '' };

  var sortedCodes = _KODE_NEGARA_LIST.map(function(k){ return k.code; }).sort(function(a,b){ return b.length - a.length; });

  if (raw.startsWith('+')) {
    for (var i = 0; i < sortedCodes.length; i++) {
      var c = sortedCodes[i];
      if (raw.startsWith(c)) {
        return { countryCode: c, number: raw.substring(c.length) };
      }
    }
    return { countryCode: '+62', number: raw.replace(/^\+62|^62|^0/, '') };
  }

  var digits = raw.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    return { countryCode: '+62', number: digits.substring(2) };
  } else if (digits.startsWith('0')) {
    return { countryCode: '+62', number: digits.substring(1) };
  }

  return { countryCode: '+62', number: digits };
}

// -- TAMBAH / EDIT KK ----------------------------------------
function openModalTambahKK() {
  document.getElementById('modal-kk-title').textContent = 'Tambah Kepala Keluarga';
  document.getElementById('form-kk').reset();
  document.getElementById('kk-id').value = '';
  document.getElementById('kk-status').value = 'Aktif';
  document.getElementById('kk-status-rumah').value = 'Tetap';
  document.getElementById('kk-no-kk').value = '';
  document.getElementById('kk-bebas-iuran').value = 'Tidak';
  if (document.getElementById('kk-blok')) document.getElementById('kk-blok').value = '';
  if (document.getElementById('kk-no-rumah')) document.getElementById('kk-no-rumah').value = '';
  if (document.getElementById('kk-kode-negara')) document.getElementById('kk-kode-negara').value = '+62';
  if (document.getElementById('kk-telp')) document.getElementById('kk-telp').value = '';

  // Tanggal Masuk & Tanggal Keluar diisi default tanggal realtime sesuai sistem
  var d = new Date();
  var year = d.getFullYear();
  var month = String(d.getMonth() + 1).padStart(2, '0');
  var day = String(d.getDate()).padStart(2, '0');
  var todayIso = year + '-' + month + '-' + day;
  document.getElementById('kk-tgl-masuk').value = todayIso;
  document.getElementById('kk-tgl-keluar').value = todayIso;

  resetBtnSaveKK();
  openModal('modal-kk');
}

function editKK(idKK) {
  var kk = _kkData.find(function(k) { return k['ID_KK'] === idKK; });
  if (!kk) { showToast('Data tidak ditemukan', 'error'); return; }

  resetBtnSaveKK();
  document.getElementById('modal-kk-title').textContent = 'Edit Kepala Keluarga';
  document.getElementById('kk-id').value            = kk['ID_KK'];
  document.getElementById('kk-no-urut').value       = kk['No_Urut'] || '';
  document.getElementById('kk-no-kk').value         = kk['No_KK'] || '';
  document.getElementById('kk-nama').value           = kk['Nama_Kepala'] || '';
  document.getElementById('kk-nik').value            = kk['NIK_Kepala'] || '';
  document.getElementById('kk-tempat-lahir').value   = kk['Tempat_Lahir'] || '';
  document.getElementById('kk-tanggal-lahir').value  = isoDate(kk['Tanggal_Lahir']);

  // Parsing Blok & No Rumah
  var rawNoRumah = String(kk['No_Rumah'] || '');
  var rawAlamat = String(kk['Alamat'] || '');
  var selBlok = '';
  var valNoRumah = rawNoRumah;

  var bloks = ['Jl Rambutan 2', 'Jl Rambutan 3', 'Jl Jambu'];
  for (var b = 0; b < bloks.length; b++) {
    if (rawNoRumah.indexOf(bloks[b]) !== -1 || rawAlamat.indexOf(bloks[b]) !== -1) {
      selBlok = bloks[b];
      break;
    }
  }

  if (selBlok) {
    valNoRumah = valNoRumah.replace(selBlok, '').replace(/No\.?/i, '').trim();
  }

  if (document.getElementById('kk-blok')) document.getElementById('kk-blok').value = selBlok;
  document.getElementById('kk-no-rumah').value       = valNoRumah;
  document.getElementById('kk-status-rumah').value   = kk['Status_Rumah'] || 'Tetap';
  var biVal = String(kk['Bebas_Iuran'] || 'Tidak').trim();
  if (biVal === 'Ya' || biVal.toLowerCase() === 'bebas') {
    document.getElementById('kk-bebas-iuran').value = 'Ya';
  } else if (biVal === 'Janda' || biVal.toLowerCase().indexOf('janda') !== -1) {
    document.getElementById('kk-bebas-iuran').value = 'Janda';
  } else {
    document.getElementById('kk-bebas-iuran').value = 'Tidak';
  }
  document.getElementById('kk-alamat').value         = kk['Alamat'] || '';

  var parsedKKTelp = parseSavedPhone(kk['No_Telp'] || '');
  if (document.getElementById('kk-kode-negara')) document.getElementById('kk-kode-negara').value = parsedKKTelp.countryCode;
  document.getElementById('kk-telp').value           = parsedKKTelp.number;

  document.getElementById('kk-email').value          = kk['Email'] || '';
  document.getElementById('kk-pekerjaan').value      = kk['Pekerjaan'] || '';
  document.getElementById('kk-status').value         = kk['Status'] || 'Aktif';
  document.getElementById('kk-tgl-masuk').value      = isoDate(kk['Tgl_Masuk']);
  document.getElementById('kk-tgl-keluar').value     = isoDate(kk['Tgl_Keluar']);
  document.getElementById('kk-keterangan').value     = kk['Keterangan'] || '';
  openModal('modal-kk');
}

function resetBtnSaveKK() {
  var btn = document.getElementById('btn-save-kk');
  if (btn) {
    btn.disabled = false;
    btn.classList.remove('opacity-60', 'cursor-not-allowed');
    btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan Data KK';
  }
}

function resetBtnSaveAnggota() {
  var btn = document.getElementById('btn-save-anggota');
  if (btn) {
    btn.disabled = false;
    btn.classList.remove('opacity-60', 'cursor-not-allowed');
    btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan Data Anggota';
  }
}

function autoFillAlamatKK() {
  var blokEl = document.getElementById('kk-blok');
  var noRumahEl = document.getElementById('kk-no-rumah');
  var alamatEl = document.getElementById('kk-alamat');
  if (!alamatEl) return;

  var blok = blokEl ? blokEl.value.trim() : '';
  var noRumah = noRumahEl ? noRumahEl.value.trim() : '';

  if (blok || noRumah) {
    var prefix = blok;
    if (noRumah) {
      prefix = (prefix ? (prefix + ' No.' + noRumah) : ('No.' + noRumah));
    }
    alamatEl.value = prefix + ' RT. 10 RW. 06 Perumnas Kalinegoro Kecamatan Mertoyudan Kabupaten Magelang';
  }
}

function saveKK(event) {
  if (event) event.preventDefault();

  var nama   = document.getElementById('kk-nama').value.trim();
  var nik    = document.getElementById('kk-nik').value.trim();
  var alamat = document.getElementById('kk-alamat').value.trim();

  if (!nama)   { showToast('Nama Kepala Keluarga wajib diisi', 'error'); return; }
  if (!nik)    { showToast('NIK wajib diisi', 'error'); return; }
  if (!alamat) { showToast('Alamat wajib diisi', 'error'); return; }

  var blokInput = document.getElementById('kk-blok') ? document.getElementById('kk-blok').value.trim() : '';
  var noRumahInput = document.getElementById('kk-no-rumah') ? document.getElementById('kk-no-rumah').value.trim() : '';
  var noRumahFinal = blokInput ? (blokInput + ' No.' + noRumahInput) : noRumahInput;

  // Ubah tampilan tombol menjadi proses simpan dan disabled untuk mencegah dobel proses
  var btnSaveKK = document.getElementById('btn-save-kk');
  if (btnSaveKK) {
    btnSaveKK.disabled = true;
    btnSaveKK.classList.add('opacity-60', 'cursor-not-allowed');
    btnSaveKK.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Proses Simpan...';
  }

  var ccKK = document.getElementById('kk-kode-negara') ? document.getElementById('kk-kode-negara').value : '+62';
  var rawKKTelp = document.getElementById('kk-telp') ? document.getElementById('kk-telp').value : '';
  var formattedKKTelp = formatPhoneToSave(ccKK, rawKKTelp);

  var id = document.getElementById('kk-id').value;
  var data = {
    No_Urut:       document.getElementById('kk-no-urut').value,
    No_KK:         document.getElementById('kk-no-kk').value.trim(),
    Nama_Kepala:   nama,
    NIK_Kepala:    nik,
    Tempat_Lahir:  document.getElementById('kk-tempat-lahir').value.trim(),
    Tanggal_Lahir: document.getElementById('kk-tanggal-lahir').value,
    No_Rumah:      noRumahFinal,
    Status_Rumah:  document.getElementById('kk-status-rumah').value,
    Bebas_Iuran:   document.getElementById('kk-bebas-iuran').value,
    Alamat:        alamat,
    No_Telp:       formattedKKTelp,
    Email:         document.getElementById('kk-email').value.trim(),
    Pekerjaan:     document.getElementById('kk-pekerjaan').value.trim(),
    Status:        document.getElementById('kk-status').value,
    Tgl_Masuk:     document.getElementById('kk-tgl-masuk').value,
    Tgl_Keluar:    document.getElementById('kk-tgl-keluar').value,
    Keterangan:    document.getElementById('kk-keterangan').value.trim()
  };

  if (id) {
    if (typeof handleActionWithApproval === 'function') {
      handleActionWithApproval({
        modul: 'warga',
        tipeAksi: 'Edit',
        idData: id,
        judulData: 'KK: ' + nama + ' (No KK: ' + (data.No_KK || '-') + ')',
        dataBaru: data,
        onDirectExecute: function() {
          google.script.run.withSuccessHandler(onSaveKKDone).withFailureHandler(onFail).updateWarga(id, data);
        },
        onSubmitted: function() {
          resetBtnSaveKK();
          closeModal('modal-kk');
        }
      });
      return;
    }
  }

  var fn = id
    ? function() { google.script.run.withSuccessHandler(onSaveKKDone).withFailureHandler(onFail).updateWarga(id, data); }
    : function() { google.script.run.withSuccessHandler(onSaveKKDone).withFailureHandler(onFail).addWarga(data); };
  fn();
}

function onSaveKKDone(res) {
  resetBtnSaveKK();
  var r = JSON.parse(res);
  showToast(r.message, r.success ? 'success' : 'error');
  if (r.success) {
    try { sessionStorage.removeItem('RT_CACHE_KK'); sessionStorage.removeItem('RT_CACHE_STATS_WARGA'); } catch(e) {}
    closeModal('modal-kk');
    loadAllKK();
    loadWargaStats();
    loadWargaList();
  }
}

// â”€â”€ HAPUS KK â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function hapusKK(idKK, nama) {
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'warga',
      tipeAksi: 'Hapus',
      idData: idKK,
      judulData: 'KK: ' + nama,
      onDirectExecute: function() {
        var msg = 'Hapus KK "' + nama + '" beserta semua anggota keluarganya? Tindakan ini tidak dapat dibatalkan.';
        if (typeof confirmDelete === 'function') {
          confirmDelete(msg, function() { executeDeleteKK(idKK); });
        } else {
          if (confirm(msg)) executeDeleteKK(idKK);
        }
      }
    });
    return;
  }

  var msg = 'Hapus KK "' + nama + '" beserta semua anggota keluarganya? Tindakan ini tidak dapat dibatalkan.';
  if (typeof confirmDelete === 'function') {
    confirmDelete(msg, function() { executeDeleteKK(idKK); });
  } else {
    if (confirm(msg)) executeDeleteKK(idKK);
  }
}

function executeDeleteKK(idKK) {
  google.script.run
    .withSuccessHandler(function(res) {
      var r = JSON.parse(res);
      showToast(r.message, r.success ? 'success' : 'error');
      if (r.success) {
        try { sessionStorage.removeItem('RT_CACHE_KK'); sessionStorage.removeItem('RT_CACHE_STATS_WARGA'); } catch(e) {}
        loadAllKK(); loadWargaStats(); loadWargaList();
      }
    })
    .withFailureHandler(onFail)
    .deleteWarga(idKK);
}

// -- ANGGOTA KELUARGA ----------------------------------------
function loadWargaList() {
  google.script.run
    .withSuccessHandler(function(res) {
      var r = JSON.parse(res);
      if (!r.success) return;
      _wargaList = r.data || [];

      // Dropdown filter di tab anggota
      var sel = document.getElementById('anggota-filter-kk');
      if (sel) {
        var currentVal = sel.value || 'ALL';
        sel.innerHTML = '<option value="ALL">Semua Kepala Keluarga (Semua KK)</option>';
        _wargaList.forEach(function(kk) {
          var opt = document.createElement('option');
          opt.value = kk['ID_KK'];
          opt.textContent = '[' + (kk['No_Urut'] || '-') + '] ' + kk['Nama_Kepala'];
          sel.appendChild(opt);
        });
        sel.value = currentVal;
      }
    })
    .withFailureHandler(function(e) { console.error(e); })
    .getWargaList();
}

function goToAnggota(idKK, namaKK) {
  var sel = document.getElementById('anggota-filter-kk');
  if (sel) sel.value = idKK;
  switchWargaTab('anggota');
}

// -- PICKER POP-UP CARI KEPALA KELUARGA ----------------------
function openModalCariKK() {
  var inp = document.getElementById('cari-kk-input');
  if (inp) inp.value = '';
  var source = (_kkData && _kkData.length > 0) ? _kkData : _wargaList;
  renderCariKKList(source);
  openModal('modal-cari-kk');
  setTimeout(function() {
    var searchEl = document.getElementById('cari-kk-input');
    if (searchEl) searchEl.focus();
  }, 100);
}

function filterCariKK() {
  var q = (document.getElementById('cari-kk-input') ? document.getElementById('cari-kk-input').value : '').toLowerCase().trim();
  var source = (_kkData && _kkData.length > 0) ? _kkData : _wargaList;
  var filtered = source.filter(function(k) {
    if (!q) return true;
    return (k['Nama_Kepala'] && k['Nama_Kepala'].toLowerCase().includes(q)) ||
           (k['NIK_Kepala']  && k['NIK_Kepala'].toLowerCase().includes(q)) ||
           (k['No_Rumah']    && k['No_Rumah'].toLowerCase().includes(q)) ||
           (k['Alamat']      && k['Alamat'].toLowerCase().includes(q));
  });
  renderCariKKList(filtered);
}

function renderCariKKList(list) {
  var container = document.getElementById('cari-kk-list');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML =
      '<div class="text-center py-10 text-gray-400">' +
      '<i class="fa-solid fa-user-slash text-3xl mb-2 block"></i>' +
      '<p class="text-sm">Tidak ditemukan Kepala Keluarga yang sesuai.</p>' +
      '</div>';
    return;
  }

  var html = '';
  list.forEach(function(kk) {
    var stRumah = kk['Status_Rumah'] || 'Tetap';
    var badgeRumah = stRumah === 'Sewa'
      ? '<span class="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">Sewa</span>'
      : '<span class="text-[10px] font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">Tetap</span>';

    html += '<div class="flex items-center justify-between p-3 border border-gray-200 rounded-xl hover:border-teal-400 hover:bg-teal-50/40 transition gap-3">';
    html += '  <div class="flex items-center gap-3 min-w-0 flex-1">';
    html += '    <div class="w-9 h-9 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs flex-shrink-0">' +
                   (kk['No_Urut'] || '#') + '</div>';
    html += '    <div class="min-w-0 flex-1">';
    html += '      <div class="font-semibold text-sm text-gray-800 flex items-center gap-2">' +
                     '<span class="truncate">' + esc(kk['Nama_Kepala']) + '</span>' + badgeRumah + '</div>';
    html += '      <div class="text-xs text-gray-500 flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5">';
    if (kk['NIK_Kepala']) {
      var canViewModalKK = window.canViewFullIdentity ? window.canViewFullIdentity(kk['ID_KK'], kk['No_KK'], kk['NIK_Kepala']) : true;
      var dNikModal = window.maskIdentity ? window.maskIdentity(kk['NIK_Kepala'], canViewModalKK) : kk['NIK_Kepala'];
      html += '      <span class="font-mono text-gray-600">NIK: ' + esc(dNikModal) + '</span>';
      html += '      <span>&bull;</span>';
    }
    if (kk['No_Rumah']) {
      html += '      <span>Rumah: <strong>' + esc(kk['No_Rumah']) + '</strong></span>';
      html += '      <span>&bull;</span>';
    }
    html += '        <span class="truncate max-w-xs">' + esc(kk['Alamat'] || '-') + '</span>';
    html += '      </div>';
    html += '    </div>';
    html += '  </div>';
    html += '  <button type="button" onclick="pilihKK(\'' + kk['ID_KK'] + '\')" ' +
            '    class="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-sm transition flex-shrink-0 cursor-pointer flex items-center gap-1">' +
            '    <i class="fa-solid fa-check"></i> Pilih' +
            '  </button>';
    html += '</div>';
  });

  container.innerHTML = html;
}

function pilihKK(idKK) {
  setKKForAnggota(idKK);
  closeModal('modal-cari-kk');
}

function setKKForAnggota(idKK) {
  var kk = _kkData.find(function(k) { return k['ID_KK'] === idKK; }) ||
           _wargaList.find(function(k) { return k['ID_KK'] === idKK; });
  var hiddenInp = document.getElementById('anggota-modal-kk');
  var displayInp = document.getElementById('anggota-modal-kk-display');
  var detailEl = document.getElementById('anggota-modal-kk-detail');

  if (kk) {
    if (hiddenInp) hiddenInp.value = kk['ID_KK'];
    if (displayInp) displayInp.value = '[' + (kk['No_Urut'] || '-') + '] ' + kk['Nama_Kepala'];
    if (detailEl) {
      detailEl.classList.remove('hidden');
      var canViewSelKK = window.canViewFullIdentity ? window.canViewFullIdentity(kk['ID_KK'], kk['No_KK'], kk['NIK_Kepala']) : true;
      var dSelNik = window.maskIdentity ? window.maskIdentity(kk['NIK_Kepala'], canViewSelKK) : (kk['NIK_Kepala'] || '-');
      detailEl.innerHTML = '<i class="fa-solid fa-circle-check mr-1"></i>' +
        'Rumah: ' + esc(kk['No_Rumah'] || '-') + ' (' + esc(kk['Status_Rumah'] || 'Tetap') + ') &bull; NIK: ' + esc(dSelNik);
    }
  } else {
    if (hiddenInp) hiddenInp.value = '';
    if (displayInp) displayInp.value = '';
    if (detailEl) {
      detailEl.classList.add('hidden');
      detailEl.textContent = '';
    }
  }
}

function loadAnggota(idKK) {
  idKK = idKK || (document.getElementById('anggota-filter-kk') ? document.getElementById('anggota-filter-kk').value : 'ALL');

  var tbody = document.getElementById('table-anggota-body');
  if (tbody) {
    tbody.innerHTML =
      '<tr><td colspan="4" class="text-center py-10 text-gray-400">' +
      '<i class="fa-solid fa-spinner fa-spin text-2xl mb-2 block"></i>Memuat data anggota...</td></tr>';
  }

  google.script.run
    .withSuccessHandler(function(res) {
      var r = JSON.parse(res);
      if (r.success) {
        _anggotaData = r.data || [];
        filterAnggotaTable();
      } else {
        showToast(r.message, 'error');
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="9" class="text-center py-10 text-red-400">' + esc(r.message) + '</td></tr>';
        }
      }
    })
    .withFailureHandler(onFail)
    .getAllAnggota(idKK);
}

function filterAnggotaTable() {
  var searchInput = document.getElementById('anggota-search');
  var q = searchInput ? searchInput.value.toLowerCase().trim() : '';

  var filtered = _anggotaData.filter(function(a) {
    if (!q) return true;
    return (a['Nama'] && a['Nama'].toLowerCase().includes(q)) ||
           (a['NIK'] && a['NIK'].toLowerCase().includes(q)) ||
           (a['Nama_Kepala'] && a['Nama_Kepala'].toLowerCase().includes(q)) ||
           (a['Tempat_Lahir'] && a['Tempat_Lahir'].toLowerCase().includes(q)) ||
           (a['Hub_Keluarga'] && a['Hub_Keluarga'].toLowerCase().includes(q));
  });

  renderAnggotaTable(filtered);
}

function renderAnggotaTable(data) {
  var tbody = document.getElementById('table-anggota-body');
  if (!tbody) return;

  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-10 text-gray-400">' +
      '<i class="fa-solid fa-user-slash text-3xl mb-2 block"></i>Belum ada data anggota keluarga</td></tr>';
    var countEl = document.getElementById('anggota-count');
    if (countEl) countEl.textContent = '';
    return;
  }

  var html = '';
  data.forEach(function(a, i) {
    var statusBadgeHtml = a['Status_Hidup'] === 'Meninggal'
      ? '<span class="text-[10px] font-medium text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded-full">Meninggal</span>'
      : '';

    var rawAnggTelp = (a['No_Telp'] !== null && a['No_Telp'] !== undefined) ? String(a['No_Telp']).trim() : '';
    var cleanAnggTelp = rawAnggTelp.replace(/\D/g, '');
    var anggTelpHtml = cleanAnggTelp
      ? '<a href="https://wa.me/' + cleanAnggTelp + '" target="_blank" class="text-emerald-700 hover:underline inline-flex items-center gap-1 font-medium text-xs"><i class="fa-brands fa-whatsapp text-emerald-600"></i> ' + esc(rawAnggTelp) + '</a>'
      : '<span class="text-gray-400 text-xs">-</span>';

    var canViewA = window.canViewFullIdentity ? window.canViewFullIdentity(a['ID_KK'], a['No_KK'], a['NIK']) : true;
    var displayA_NIK = window.maskIdentity ? window.maskIdentity(a['NIK'], canViewA) : (a['NIK'] || '-');

    html += '<tr class="hover:bg-gray-50 transition">';
    html += '<td class="px-3 py-3"><div class="font-semibold text-gray-800 flex items-center gap-1.5 flex-wrap">' + esc(a['Nama']) + statusBadgeHtml + '</div>' +
            '<div class="font-mono text-xs text-gray-400 mt-0.5">NIK: ' + esc(displayA_NIK) + '</div></td>';
    html += '<td class="px-3 py-3">' +
            '<div class="text-xs font-medium text-gray-800"><i class="fa-solid fa-house text-teal-600 text-[10px] mr-1"></i>' + esc(a['Nama_Kepala'] || '-') + '</div>' +
            '<div class="text-xs text-gray-500 mt-0.5">' + esc(a['Hub_Keluarga'] || '-') + '</div></td>';
    html += '<td class="px-3 py-3">' + anggTelpHtml + '</td>';
    html += '<td class="px-3 py-3"><div class="flex items-center justify-center gap-1">';
    if (typeof hasAccess === 'function' ? hasAccess('warga', 'edit') : true) {
      html += '<button type="button" title="Edit Anggota" onclick="editAnggota(\'' + a['ID_Anggota'] + '\')" class="p-1.5 text-amber-500 hover:bg-amber-50 rounded-lg transition cursor-pointer"><i class="fa-solid fa-pen text-xs"></i></button>';
    }
    if (typeof hasAccess === 'function' ? hasAccess('warga', 'delete') : true) {
      html += '<button type="button" title="Hapus Anggota" onclick="hapusAnggota(\'' + a['ID_Anggota'] + '\',\'' + esc(a['Nama']) + '\')" class="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition cursor-pointer"><i class="fa-solid fa-trash text-xs"></i></button>';
    }
    html += '</div></td></tr>';
  });

  tbody.innerHTML = html;
  var countEl = document.getElementById('anggota-count');
  if (countEl) countEl.textContent = 'Menampilkan ' + data.length + ' anggota keluarga';
}

function openModalTambahAnggota() {
  document.getElementById('modal-anggota-title').textContent = 'Tambah Anggota Keluarga';
  document.getElementById('form-anggota').reset();
  document.getElementById('anggota-id').value = '';
  document.getElementById('anggota-status').value = 'Hidup';
  if (document.getElementById('anggota-kode-negara')) document.getElementById('anggota-kode-negara').value = '+62';
  if (document.getElementById('anggota-telp')) document.getElementById('anggota-telp').value = '';

  var currentFilterKK = document.getElementById('anggota-filter-kk') ? document.getElementById('anggota-filter-kk').value : '';
  if (currentFilterKK && currentFilterKK !== 'ALL') {
    setKKForAnggota(currentFilterKK);
  } else {
    setKKForAnggota('');
  }
  resetBtnSaveAnggota();
  openModal('modal-anggota');
}
window.openModalTambahAnggota = openModalTambahAnggota;
window.openModalTambahAnggotaWarga = openModalTambahAnggota;

function editAnggota(idAnggota) {
  var a = _anggotaData.find(function(x) { return x['ID_Anggota'] === idAnggota; });
  if (!a) { showToast('Data tidak ditemukan', 'error'); return; }

  resetBtnSaveAnggota();
  document.getElementById('modal-anggota-title').textContent = 'Edit Anggota Keluarga';
  document.getElementById('anggota-id').value             = a['ID_Anggota'];
  setKKForAnggota(a['ID_KK'] || '');
  document.getElementById('anggota-nama').value           = a['Nama'] || '';
  document.getElementById('anggota-nik').value            = a['NIK'] || '';
  document.getElementById('anggota-tempat-lahir').value   = a['Tempat_Lahir'] || '';
  document.getElementById('anggota-tanggal-lahir').value  = isoDate(a['Tanggal_Lahir']);
  document.getElementById('anggota-jk').value             = a['Jenis_Kelamin'] || '';
  document.getElementById('anggota-hub').value            = a['Hub_Keluarga'] || '';

  var parsedAnggTelp = parseSavedPhone(a['No_Telp'] || '');
  if (document.getElementById('anggota-kode-negara')) document.getElementById('anggota-kode-negara').value = parsedAnggTelp.countryCode;
  if (document.getElementById('anggota-telp')) document.getElementById('anggota-telp').value = parsedAnggTelp.number;

  document.getElementById('anggota-status').value         = a['Status_Hidup'] || 'Hidup';
  document.getElementById('anggota-keterangan').value     = a['Keterangan'] || '';
  openModal('modal-anggota');
}

function saveAnggota() {
  var idKK = document.getElementById('anggota-modal-kk').value;
  var nama = document.getElementById('anggota-nama').value.trim();
  var hub  = document.getElementById('anggota-hub').value;

  if (!idKK) { showToast('Pilih Kepala Keluarga terlebih dahulu dengan menekan tombol Cari KK', 'error'); return; }
  if (!nama) { showToast('Nama anggota wajib diisi', 'error'); return; }
  if (!hub)  { showToast('Hubungan keluarga wajib dipilih', 'error'); return; }

  // Ubah tampilan tombol menjadi proses simpan dan disabled untuk menghindari dobel proses
  var btnSaveAnggota = document.getElementById('btn-save-anggota');
  if (btnSaveAnggota) {
    btnSaveAnggota.disabled = true;
    btnSaveAnggota.classList.add('opacity-60', 'cursor-not-allowed');
    btnSaveAnggota.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Proses Simpan...';
  }

  var ccAngg = document.getElementById('anggota-kode-negara') ? document.getElementById('anggota-kode-negara').value : '+62';
  var rawAnggTelp = document.getElementById('anggota-telp') ? document.getElementById('anggota-telp').value : '';
  var formattedAnggTelp = formatPhoneToSave(ccAngg, rawAnggTelp);

  var id   = document.getElementById('anggota-id').value;
  var data = {
    ID_KK:         idKK,
    Nama:          nama,
    NIK:           document.getElementById('anggota-nik').value.trim(),
    Tempat_Lahir:  document.getElementById('anggota-tempat-lahir').value.trim(),
    Tanggal_Lahir: document.getElementById('anggota-tanggal-lahir').value,
    Jenis_Kelamin: document.getElementById('anggota-jk').value,
    Hub_Keluarga:  hub,
    No_Telp:       formattedAnggTelp,
    Status_Hidup:  document.getElementById('anggota-status').value,
    Keterangan:    document.getElementById('anggota-keterangan').value.trim()
  };

  if (id) {
    google.script.run
      .withSuccessHandler(onSaveAnggotaDone)
      .withFailureHandler(onFail)
      .updateAnggota(id, data);
  } else {
    google.script.run
      .withSuccessHandler(onSaveAnggotaDone)
      .withFailureHandler(onFail)
      .addAnggota(data);
  }
}

function onSaveAnggotaDone(res) {
  resetBtnSaveAnggota();
  var r = JSON.parse(res);
  showToast(r.message, r.success ? 'success' : 'error');
  if (r.success) {
    closeModal('modal-anggota');
    var filterSel = document.getElementById('anggota-filter-kk');
    loadAnggota(filterSel ? filterSel.value : 'ALL');
    loadWargaStats();
  }
}

function hapusAnggota(idAnggota, nama) {
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'anggota',
      tipeAksi: 'Hapus',
      idData: idAnggota,
      judulData: 'Anggota: ' + nama,
      onDirectExecute: function() {
        var msg = 'Hapus anggota "' + nama + '"?';
        if (typeof confirmDelete === 'function') {
          confirmDelete(msg, function() { executeDeleteAnggota(idAnggota); });
        } else {
          if (confirm(msg)) executeDeleteAnggota(idAnggota);
        }
      }
    });
    return;
  }

  var msg = 'Hapus anggota "' + nama + '"?';
  if (typeof confirmDelete === 'function') {
    confirmDelete(msg, function() { executeDeleteAnggota(idAnggota); });
  } else {
    if (confirm(msg)) executeDeleteAnggota(idAnggota);
  }
}

function executeDeleteAnggota(idAnggota) {
  google.script.run
    .withSuccessHandler(function(res) {
      var r = JSON.parse(res);
      showToast(r.message, r.success ? 'success' : 'error');
      if (r.success) {
        var filterSel = document.getElementById('anggota-filter-kk');
        loadAnggota(filterSel ? filterSel.value : 'ALL');
        loadWargaStats();
      }
    })
    .withFailureHandler(onFail)
    .deleteAnggota(idAnggota);
}

// -- Helpers -------------------------------------------------
function statusBadge(status) {
  var map = {
    'Aktif':     'text-green-700 bg-green-100',
    'Pindah':    'text-red-600 bg-red-100',
    'Meninggal': 'text-gray-600 bg-gray-100'
  };
  var cls = map[status] || 'text-gray-600 bg-gray-100';
  return '<span class="text-xs font-semibold ' + cls + ' px-2.5 py-0.5 rounded-full">' + (status || '-') + '</span>';
}

function isoDate(val) {
  if (!val) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  var parts = String(val).split('/');
  if (parts.length === 3) return parts[2] + '-' + parts[1] + '-' + parts[0];
  try {
    var d = new Date(val);
    if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
  } catch(e) {}
  return '';
}

function formatTglIndo(val) {
  if (!val) return '';
  var iso = isoDate(val);
  if (!iso) return String(val);
  var p = iso.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function esc(s) {
  if (!s && s !== 0) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function onFail(e) {
  resetBtnSaveKK();
  resetBtnSaveAnggota();
  var msg = (e && e.message) ? e.message : 'Terjadi kesalahan sistem';
  if (typeof showToast === 'function') {
    showToast(msg, 'error');
  } else {
    alert(msg);
  }
}

// -- CETAK KARTU KELUARGA (PDF) ------------------------------
function cetakKKPDF(idKK) {
  if (!idKK) {
    showToast('Pilih Kepala Keluarga terlebih dahulu', 'warning');
    return;
  }
  showToast('Sedang menyiapkan dokumen Kartu Keluarga (PDF)...', 'info');

  google.script.run
    .withSuccessHandler(function(res) {
      var r = JSON.parse(res);
      if (!r.success) {
        showToast(r.message, 'error');
        return;
      }

      // Download file PDF otomatis jika base64 tersedia
      if (r.data.base64) {
        var a = document.createElement('a');
        a.href = r.data.base64;
        a.download = r.data.filename || 'Kartu_Keluarga.pdf';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }

      // Tampilkan pratinjau modal siap cetak
      var iframe = document.getElementById('iframe-pdf-kk');
      if (iframe && r.data.html) {
        iframe.srcdoc = r.data.html;
        openModal('modal-pdf-kk');
      }

      showToast('Dokumen Kartu Keluarga PDF berhasil dibuat', 'success');
    })
    .withFailureHandler(function(err) {
      showToast('Gagal mencetak KK PDF: ' + err.message, 'error');
    })
    .exportKKPdf(idKK);
}

function cetakIframePDF(iframeId) {
  var iframe = document.getElementById(iframeId);
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  }
}

// Auto-initialize saat komponen terpasang di DOM
if (typeof window.currentPage !== 'undefined' && window.currentPage === 'warga') {
  initWargaPage();
}