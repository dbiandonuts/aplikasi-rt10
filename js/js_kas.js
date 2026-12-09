// ---- State & Safe Fallbacks ----
var kasCurrentTab   = 'overview';
var kasAllData      = [];
var kasSaldo        = {};
var kasCurrentFilter = {};

if (typeof formatRp !== 'function') {
  function formatRp(amount) {
    if (amount === undefined || amount === null || isNaN(amount)) return 'Rp 0';
    return 'Rp ' + Number(amount).toLocaleString('id-ID');
  }
}

// ---- Helper Tanggal Bulan Berjalan ----
function getBulanBerjalanDateRange() {
  var now = new Date();
  var year = now.getFullYear();
  var month = now.getMonth();
  
  var firstDay = new Date(year, month, 1);
  var lastDay = new Date(year, month + 1, 0);

  var yyyy1 = firstDay.getFullYear();
  var mm1 = String(firstDay.getMonth() + 1).padStart(2, '0');
  var dd1 = String(firstDay.getDate()).padStart(2, '0');
  var startStr = yyyy1 + '-' + mm1 + '-' + dd1;

  var yyyy2 = lastDay.getFullYear();
  var mm2 = String(lastDay.getMonth() + 1).padStart(2, '0');
  var dd2 = String(lastDay.getDate()).padStart(2, '0');
  var endStr = yyyy2 + '-' + mm2 + '-' + dd2;

  return { start: startStr, end: endStr };
}

function setDefaultKasFilterDates() {
  var range = getBulanBerjalanDateRange();
  var elStart = document.getElementById('filter-kas-start');
  var elEnd = document.getElementById('filter-kas-end');
  if (elStart) elStart.value = range.start;
  if (elEnd) elEnd.value = range.end;
}

// ---- Init ----
function initKasPage() {
  try {
    var role = currentUser ? String(currentUser.role || '').toLowerCase().trim() : '';
    var canUseHeaderAddKas = (role === 'super admin' || role === 'superadmin' || role === 'ketua rt' || role === 'ketuart' || role === 'admin');
    var btnH = document.getElementById('btn-tambah-kas-header');
    if (btnH) {
      btnH.style.display = '';
      btnH.disabled = !canUseHeaderAddKas;
      btnH.classList.toggle('opacity-50', !canUseHeaderAddKas);
      btnH.classList.toggle('cursor-not-allowed', !canUseHeaderAddKas);
      btnH.title = canUseHeaderAddKas ? 'Tambah Transaksi Kas' : 'Hanya aktif untuk Ketua RT, Admin, atau Super Admin';
    }
  } catch(e) {}

  // Set tahun
  var now = new Date();
  var sel = document.getElementById('kas-rekap-tahun');
  if (sel) {
    sel.innerHTML = '';
    for (var y = now.getFullYear(); y >= now.getFullYear() - 5; y--) {
      var opt = document.createElement('option');
      opt.value = y; opt.textContent = y;
      sel.appendChild(opt);
    }
  }
  // Set petugas default
  if (currentUser) document.getElementById('kas-petugas').value = currentUser.nama || '';
  // Set tanggal default form transaksi
  document.getElementById('kas-tanggal').value = new Date().toISOString().split('T')[0];

  // Set default filter tanggal mulai dan tanggal akhir (bulan berjalan)
  setDefaultKasFilterDates();

  loadKasOverview();
}

// ---- Switch Tab ----
function switchKasTab(tab, el) {
  kasCurrentTab = tab;
  // Update tab buttons
  document.querySelectorAll('.kas-tab-btn').forEach(function(b) { b.classList.remove('active'); });
  if (el) el.classList.add('active');

  var pOverview = document.getElementById('kas-panel-overview');
  var pSubkas = document.getElementById('kas-panel-subkas');

  if (tab === 'overview') {
    if (pOverview) pOverview.classList.remove('hidden');
    if (pSubkas) pSubkas.classList.add('hidden');
    loadKasOverview();
  } else {
    if (pOverview) pOverview.classList.add('hidden');
    if (pSubkas) pSubkas.classList.remove('hidden');

    var elTitle = document.getElementById('subkas-title-name');
    if (elTitle) elTitle.textContent = tab === '17an' ? '17 Agustus' : tab;

    var elSaldo = document.getElementById('subkas-saldo-display');
    if (elSaldo) elSaldo.textContent = formatRp(kasSaldo[tab] || 0);

    try {
      var role = currentUser ? String(currentUser.role || '').toLowerCase().trim() : '';
      var isFullAdmin = (role === 'super admin' || role === 'ketua rt' || role === 'bendahara');
      var canManageThisTab = isFullAdmin;
      if (!canManageThisTab) {
        if (role === 'seksi inventaris' && tab === 'Inventaris') canManageThisTab = true;
        else if (role === 'seksi sosial' && tab === 'Sosial') canManageThisTab = true;
        else if (role === 'seksi 17an' && tab === '17an') canManageThisTab = true;
      }
      var btnSub = document.getElementById('btn-tambah-kas-subkas');
      if (btnSub) btnSub.style.display = canManageThisTab ? '' : 'none';
    } catch(e) {}

    // Reset filter jenis transaksi dan set tanggal default awal & akhir bulan berjalan
    var elFilterJenis = document.getElementById('filter-jenis-transaksi');
    if (elFilterJenis) elFilterJenis.value = '';
    setDefaultKasFilterDates();
    loadKasSubKas(tab);
  }
}
window.switchKasTab = switchKasTab;
window.initKasPage = initKasPage;
window.loadKasSubKas = loadKasSubKas;
window.filterKasSubKas = filterKasSubKas;
window.setDefaultKasFilterDates = setDefaultKasFilterDates;
window.loadKasOverview = loadKasOverview;

// ---- Load Saldo & Rekap Sekaligus (Fast Single-Pass Overview with SWR) ----
function clearKasCache() {
  try {
    for (var k in sessionStorage) {
      if (k.indexOf('RT_CACHE_KAS_') === 0) sessionStorage.removeItem(k);
    }
  } catch(e) {}
}

function loadKasOverview() {
  var tbody = document.getElementById('rekap-bulanan-body');
  var tahun = document.getElementById('kas-rekap-tahun') ? document.getElementById('kas-rekap-tahun').value : new Date().getFullYear();
  var cacheKey = 'RT_CACHE_KAS_OVERVIEW_' + tahun;

  // SWR: Tampilkan data dari sessionStorage secara instan (0ms response)
  var hasCache = false;
  try {
    var raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      var cached = JSON.parse(raw);
      if (cached && cached.saldo) {
        kasSaldo = cached.saldo;
        ['Utama','Sosial','17an','Inventaris','Lain','Total'].forEach(function(k) {
          var el = document.getElementById('saldo-' + k.replace(/\s/g,''));
          if (el) el.textContent = formatRp(cached.saldo[k] || 0);
        });
        renderGrafikSaldo(cached.saldo);
      }
      if (cached && cached.per_bulan) {
        renderRekapBulanan(cached.per_bulan);
      }
      hasCache = true;
    }
  } catch(eCache) {}

  if (!hasCache && tbody) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-gray-400"><i class="fa fa-spinner fa-spin mr-1 text-teal-600"></i> Memuat data rekap...</td></tr>';
  }

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success && r.data) {
          try { sessionStorage.setItem(cacheKey, JSON.stringify(r.data)); } catch(e) {}
          if (r.data.saldo) {
            kasSaldo = r.data.saldo;
            ['Utama','Sosial','17an','Inventaris','Lain','Total'].forEach(function(k) {
              var el = document.getElementById('saldo-' + k.replace(/\s/g,''));
              if (el) el.textContent = formatRp(r.data.saldo[k] || 0);
            });
            renderGrafikSaldo(r.data.saldo);
          }
          if (r.data.per_bulan) {
            renderRekapBulanan(r.data.per_bulan);
          }
        } else {
          if (!hasCache && tbody) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-red-500"><i class="fa fa-circle-exclamation mr-1"></i> ' + ((r && r.message) ? r.message : 'Gagal memuat rekap') + '</td></tr>';
          }
          if (!hasCache) showToast((r && r.message) ? r.message : 'Gagal memuat overview kas', 'error');
        }
      } catch(err) {
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-red-500">Gagal memproses data rekap</td></tr>';
        }
      }
    })
    .withFailureHandler(function(e) {
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-red-500"><i class="fa fa-triangle-exclamation mr-1"></i> Gagal koneksi: ' + ((e && e.message) ? e.message : e) + '</td></tr>';
      }
      showToast('Gagal memuat rekap kas: ' + ((e && e.message) ? e.message : e), 'error');
    })
    .getKasOverview({ tahun: parseInt(tahun) });
}

// Alias kompatibilitas
function loadSaldoKas() {
  loadKasOverview();
}

function loadRekapKas() {
  loadKasOverview();
}

function renderRekapBulanan(data) {
  var tbody = document.getElementById('rekap-bulanan-body');
  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-gray-400">Tidak ada data</td></tr>';
    return;
  }
  var html = '';
  var totalMasuk = 0, totalKeluar = 0, totalSaldo = 0;
  data.forEach(function(d) {
    totalMasuk  += d.pemasukan;
    totalKeluar += d.pengeluaran;
    totalSaldo  += d.saldo;
    var saldoClass = d.saldo >= 0 ? 'text-teal-700 font-medium' : 'text-red-600 font-medium';
    html += '<tr class="border-b border-gray-50 hover:bg-gray-50 transition-colors">';
    html += '<td class="px-3 py-2 text-gray-700">' + d.bulan + '</td>';
    html += '<td class="px-3 py-2 text-right text-green-700">' + (d.pemasukan > 0 ? formatRp(d.pemasukan) : '-') + '</td>';
    html += '<td class="px-3 py-2 text-right text-red-700">' + (d.pengeluaran > 0 ? formatRp(d.pengeluaran) : '-') + '</td>';
    html += '<td class="px-3 py-2 text-right ' + saldoClass + '">' + formatRp(d.saldo) + '</td>';
    html += '</tr>';
  });
  html += '<tr class="bg-gray-50 font-semibold">';
  html += '<td class="px-3 py-2 text-gray-800">Total</td>';
  html += '<td class="px-3 py-2 text-right text-green-700">' + formatRp(totalMasuk) + '</td>';
  html += '<td class="px-3 py-2 text-right text-red-700">' + formatRp(totalKeluar) + '</td>';
  html += '<td class="px-3 py-2 text-right ' + (totalSaldo >= 0 ? 'text-teal-700' : 'text-red-600') + '">' + formatRp(totalSaldo) + '</td>';
  html += '</tr>';
  tbody.innerHTML = html;
}

function renderGrafikSaldo(saldo) {
  var container = document.getElementById('grafik-saldo');
  var subkas = ['Utama','Sosial','17an','Inventaris','Lain'];
  var colors  = ['bg-teal-500','bg-blue-500','bg-red-500','bg-purple-500','bg-orange-500'];
  var total   = Math.max(saldo.Total, 1);
  var html = '';
  subkas.forEach(function(k, i) {
    var val    = Math.max(saldo[k] || 0, 0);
    var pct    = Math.min(Math.round((val / total) * 100), 100);
    var label  = k === '17an' ? '17 Agustus' : k;
    html += '<div>';
    html += '<div class="flex justify-between text-xs text-gray-600 mb-1"><span>' + label + '</span><span class="font-medium">' + formatRp(val) + '</span></div>';
    html += '<div class="h-2 bg-gray-100 rounded-full overflow-hidden">';
    html += '<div class="h-full ' + colors[i] + ' rounded-full transition-all duration-500" style="width:' + pct + '%"></div>';
    html += '</div></div>';
  });
  container.innerHTML = html;
}

// ---- Load Sub-Kas ----
function loadKasSubKas(jenis) {
  var jenisFil  = document.getElementById('filter-jenis-transaksi').value;
  var startDate = document.getElementById('filter-kas-start').value;
  var endDate   = document.getElementById('filter-kas-end').value;
  var filter    = { jenis_kas: jenis };
  if (jenisFil)  filter.jenis_transaksi = jenisFil;
  if (startDate) filter.startDate       = startDate;
  if (endDate)   filter.endDate         = endDate;

  showLoading('table-kas-subkas');
  google.script.run
    .withSuccessHandler(function(res) {
      var r = JSON.parse(res);
      if (r.success) renderKasSubKasTable(r.data);
      else showToast(r.message, 'error');
    })
    .withFailureHandler(function(e) { showToast(e.message, 'error'); })
    .getAllKas(filter);
}

function filterKasSubKas() {
  loadKasSubKas(kasCurrentTab);
}

function renderKasSubKasTable(data) {
  var tbody = document.getElementById('table-kas-subkas');
  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-10 text-gray-400"><i class="fa-solid fa-inbox text-2xl mb-2 block"></i>Tidak ada transaksi pada filter ini</td></tr>';
    return;
  }

  // Pengurutan ascending seluruh transaksi kas (dari tanggal/waktu terendah ke terbaru)
  data.sort(function(a, b) {
    function parseDate(v) {
      if (!v) return 0;
      if (typeof v === 'string') {
        var p = v.trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
        if (p) return new Date(parseInt(p[3]), parseInt(p[2])-1, parseInt(p[1])).getTime();
        var iso = v.trim().match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
        if (iso) return new Date(parseInt(iso[1]), parseInt(iso[2])-1, parseInt(iso[3])).getTime();
      }
      var d = new Date(v);
      return isNaN(d.getTime()) ? 0 : d.getTime();
    }
    var ta = parseDate(a.Tanggal);
    var tb = parseDate(b.Tanggal);
    if (ta !== tb) return ta - tb;
    return String(a.ID_Kas || a.id || '').localeCompare(String(b.ID_Kas || b.id || ''));
  });
  function esc(s) { return String(s || '').replace(/'/g, "\\'").replace(/"/g, '&quot;'); }

  var html = '';
  data.forEach(function(d) {
    var isMasuk = d.Jenis_Transaksi === 'Pemasukan';
    var isBatal = (d.Status === 'Dibatalkan');
    var asalModul = d.Asal_Modul || 'Kas RT';
    var isFromOther = (asalModul !== 'Kas RT');

    var trStyle = isBatal ? 'class="border-b border-gray-100 bg-rose-50/20 text-gray-400 hover:bg-rose-50/30 transition-colors"' : 'class="border-b border-gray-50 hover:bg-gray-50 transition-colors"';
    var strikeClass = isBatal ? 'line-through text-gray-400' : 'text-gray-700';

    html += '<tr ' + trStyle + '>';
    html += '<td class="px-4 py-3 whitespace-nowrap ' + strikeClass + '">' + formatTgl(d.Tanggal) + '</td>';
    html += '<td class="px-4 py-3"><span class="px-2 py-0.5 ' + (isBatal ? 'bg-gray-100 text-gray-400' : 'bg-gray-100 text-gray-700') + ' rounded-full text-xs ' + strikeClass + '">' + (d.Kategori || '-') + '</span></td>';
    
    // Deskripsi + catatan pembatalan jika ada
    var descText = (d.Deskripsi || '-');
    if (isBatal && d.Alasan_Batal) {
      descText += '<div class="text-[11px] text-rose-600 font-semibold italic mt-0.5"><i class="fa fa-info-circle mr-1"></i>' + esc(d.Alasan_Batal) + '</div>';
    }
    html += '<td class="px-4 py-3 max-w-xs truncate ' + (isBatal ? 'text-gray-400' : 'text-gray-700') + '">' + descText + '</td>';
    
    // Pemasukan & Pengeluaran
    var masukVal = isMasuk ? formatRp(d.Jumlah) : '';
    var keluarVal = !isMasuk ? formatRp(d.Jumlah) : '';
    html += '<td class="px-4 py-3 text-right font-medium ' + (isBatal ? 'line-through text-gray-400' : 'text-green-700') + '">' + masukVal + '</td>';
    html += '<td class="px-4 py-3 text-right font-medium ' + (isBatal ? 'line-through text-gray-400' : 'text-red-700') + '">' + keluarVal + '</td>';
    html += '<td class="px-4 py-3 text-gray-600 text-xs">' + (d.Petugas || '-') + '</td>';

    // Kolom AKSI
    html += '<td class="px-4 py-3 text-center whitespace-nowrap">';
    if (isFromOther) {
      // Transaksi dari menu lain (Inventaris, Iuran RT, Arisan) TIDAK BISA DIHAPUS / DIEDIT dari menu Kas RT
      html += '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-300" title="Transaksi berasal dari modul ' + asalModul + '. Tidak dapat dibatalkan dari menu Kas RT, hanya bisa dibatalkan dari menu ' + asalModul + ' tempat transaksi dilakukan.">' +
              '<i class="fa fa-lock text-[10px] text-gray-400"></i> ' + asalModul + '</span>';
    } else {
      // Transaksi dari menu Kas RT
      if (isBatal) {
        // Sudah dibatalkan (riwayat tetap ada)
        html += '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-700 border border-rose-300" title="' + esc(d.Alasan_Batal || 'Transaksi telah dibatalkan') + '">' +
                '<i class="fa fa-ban text-[10px]"></i> Dibatalkan</span>';
      } else {
        // HANYA ADA AKSI PEMBATALAN TRANSAKSI (Hanya untuk pengurus yang berwenang pada pos kas ini)
        var role = currentUser ? String(currentUser.role || '').toLowerCase().trim() : '';
        var isFullAdmin = (role === 'super admin' || role === 'ketua rt' || role === 'bendahara');
        var canManageThisKas = isFullAdmin;
        if (!canManageThisKas) {
          if (role === 'seksi inventaris' && d.Jenis_Kas === 'Inventaris') canManageThisKas = true;
          else if (role === 'seksi sosial' && d.Jenis_Kas === 'Sosial') canManageThisKas = true;
          else if (role === 'seksi 17an' && d.Jenis_Kas === '17an') canManageThisKas = true;
        }
        if (canManageThisKas) {
          html += '<button type="button" onclick="konfirmasiBatalkanKas(\'' + d.ID_Kas + '\', \'' + esc(d.Deskripsi || d.Kategori || 'Transaksi') + '\', ' + (d.Jumlah || 0) + ')" class="btn btn-sm text-xs font-semibold px-2.5 py-1 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg shadow-xs transition inline-flex items-center gap-1 cursor-pointer" title="Batalkan transaksi kas ini">' +
                  '<i class="fa fa-ban text-[10px]"></i> Batalkan</button>';
        } else {
          html += '<span class="text-gray-400 text-xs">-</span>';
        }
      }
    }
    html += '</td></tr>';
  });
  tbody.innerHTML = html;
}

// ---- Pengaturan Dropdown Sub-Kas Sesuai Jabatan Pengurus ----
function setupKasJenisDropdown(defaultVal) {
  var sel = document.getElementById('kas-jenis-kas');
  if (!sel) return;
  var role = currentUser ? String(currentUser.role || '').toLowerCase().trim() : '';
  var isFullAdmin = (role === 'super admin' || role === 'ketua rt' || role === 'bendahara');

  var noteEl = document.getElementById('kas-subkas-role-note');
  if (!noteEl) {
    noteEl = document.createElement('div');
    noteEl.id = 'kas-subkas-role-note';
    noteEl.className = 'text-[11px] font-semibold mt-1.5';
    sel.parentNode.appendChild(noteEl);
  }

  if (isFullAdmin) {
    sel.innerHTML = 
      '<option value="Utama">Kas Utama (Operasional RT)</option>' +
      '<option value="Sosial">Kas Sosial (Santunan / Bantuan)</option>' +
      '<option value="17an">Kas 17an (HUT RI / Kegiatan Warga)</option>' +
      '<option value="Inventaris">Kas Inventaris (Aset & Sarpras)</option>' +
      '<option value="Lain">Kas Lain (Pos Cadangan / Khusus)</option>';
    sel.disabled = false;
    sel.value = defaultVal || 'Utama';
    noteEl.className = 'text-[11px] text-gray-500 font-medium mt-1.5';
    noteEl.innerHTML = '<i class="fa fa-info-circle text-teal-600 mr-1"></i>Default: Kas Utama. Anda dapat memilih seluruh sub-kas.';
  } else if (role === 'seksi inventaris') {
    sel.innerHTML = '<option value="Inventaris" selected>Kas Inventaris (Aset & Sarpras)</option>';
    sel.value = 'Inventaris';
    sel.disabled = true;
    noteEl.className = 'text-[11px] text-amber-700 font-semibold mt-1.5';
    noteEl.innerHTML = '<i class="fa fa-lock text-amber-600 mr-1"></i>Terkunci pada Kas Inventaris sesuai jabatan Seksi Inventaris.';
  } else if (role === 'seksi sosial') {
    sel.innerHTML = '<option value="Sosial" selected>Kas Sosial (Santunan / Bantuan)</option>';
    sel.value = 'Sosial';
    sel.disabled = true;
    noteEl.className = 'text-[11px] text-amber-700 font-semibold mt-1.5';
    noteEl.innerHTML = '<i class="fa fa-lock text-amber-600 mr-1"></i>Terkunci pada Kas Sosial sesuai jabatan Seksi Sosial.';
  } else if (role === 'seksi 17an') {
    sel.innerHTML = '<option value="17an" selected>Kas 17an (HUT RI / Kegiatan Warga)</option>';
    sel.value = '17an';
    sel.disabled = true;
    noteEl.className = 'text-[11px] text-amber-700 font-semibold mt-1.5';
    noteEl.innerHTML = '<i class="fa fa-lock text-amber-600 mr-1"></i>Terkunci pada Kas 17an sesuai jabatan Seksi 17an.';
  } else {
    sel.innerHTML = '<option value="">-- Tidak Berhak Menginput Kas --</option>';
    sel.value = '';
    sel.disabled = true;
    noteEl.className = 'text-[11px] text-rose-600 font-semibold mt-1.5';
    noteEl.innerHTML = '<i class="fa fa-ban text-rose-600 mr-1"></i>Anda tidak memiliki wewenang menginput transaksi kas.';
  }
}

// ---- Modal ----
function openModalTambahKas() {
  var role = currentUser ? String(currentUser.role || '').toLowerCase().trim() : '';
  var canUseHeaderAddKas = (role === 'super admin' || role === 'superadmin' || role === 'ketua rt' || role === 'ketuart' || role === 'admin');
  if (!canUseHeaderAddKas) {
    showToast('Tombol ini hanya aktif untuk Ketua RT, Admin, atau Super Admin', 'warning');
    return;
  }

  resetKasForm();
  setupKasJenisDropdown('Utama');
  document.getElementById('modal-kas-title').textContent = 'Tambah Transaksi Kas';
  openModal('modal-kas');
}

function openModalTambahKasSubKas() {
  var role = currentUser ? String(currentUser.role || '').toLowerCase().trim() : '';
  var isFullAdmin = (role === 'super admin' || role === 'ketua rt' || role === 'bendahara');
  if (!isFullAdmin) {
    if (role === 'seksi inventaris' && kasCurrentTab !== 'Inventaris') {
      showToast('Seksi Inventaris hanya berwenang pada Kas Inventaris', 'warning');
      return;
    }
    if (role === 'seksi sosial' && kasCurrentTab !== 'Sosial') {
      showToast('Seksi Sosial hanya berwenang pada Kas Sosial', 'warning');
      return;
    }
    if (role === 'seksi 17an' && kasCurrentTab !== '17an') {
      showToast('Seksi 17an hanya berwenang pada Kas 17an', 'warning');
      return;
    }
    if (role !== 'seksi inventaris' && role !== 'seksi sosial' && role !== 'seksi 17an') {
      showToast('Anda tidak memiliki wewenang untuk menambah transaksi kas', 'warning');
      return;
    }
  }

  resetKasForm();
  setupKasJenisDropdown(kasCurrentTab);
  document.getElementById('modal-kas-title').textContent = 'Tambah Transaksi Kas ' + (kasCurrentTab === '17an' ? '17 Agustus' : kasCurrentTab);
  openModal('modal-kas');
}

function resetKasForm() {
  document.getElementById('kas-edit-id').value       = '';
  document.getElementById('kas-tanggal').value        = new Date().toISOString().split('T')[0];
  document.getElementById('kas-kategori').value       = '';
  document.getElementById('kas-deskripsi').value      = '';
  document.getElementById('kas-jumlah').value         = '';
  document.getElementById('kas-referensi').value      = '';
  document.getElementById('kas-jumlah-preview').textContent = '';
  if (currentUser) document.getElementById('kas-petugas').value = currentUser.nama || '';
  document.querySelectorAll('input[name="kas-jenis-transaksi"]').forEach(function(r) { r.checked = false; });
  updateJenisKasUI();
}

function updateJenisKasUI() {
  var sel = document.querySelector('input[name="kas-jenis-transaksi"]:checked');
  var lblMasuk = document.getElementById('label-jenis-pemasukan');
  var lblKeluar = document.getElementById('label-jenis-pengeluaran');
  if (!lblMasuk || !lblKeluar) return;

  if (sel && sel.value === 'Pemasukan') {
    lblMasuk.className = 'cursor-pointer border-2 border-emerald-500 bg-emerald-100/70 rounded-xl p-3 flex items-center gap-3 transition shadow-xs ring-2 ring-emerald-400/30';
    lblKeluar.className = 'cursor-pointer border-2 border-gray-200 bg-gray-50/50 rounded-xl p-3 flex items-center gap-3 transition hover:border-rose-300 opacity-60';
  } else if (sel && sel.value === 'Pengeluaran') {
    lblKeluar.className = 'cursor-pointer border-2 border-rose-500 bg-rose-100/70 rounded-xl p-3 flex items-center gap-3 transition shadow-xs ring-2 ring-rose-400/30';
    lblMasuk.className = 'cursor-pointer border-2 border-gray-200 bg-gray-50/50 rounded-xl p-3 flex items-center gap-3 transition hover:border-emerald-300 opacity-60';
  } else {
    lblMasuk.className = 'cursor-pointer border-2 border-emerald-200 bg-emerald-50/50 rounded-xl p-3 flex items-center gap-3 transition hover:border-emerald-400';
    lblKeluar.className = 'cursor-pointer border-2 border-rose-200 bg-rose-50/50 rounded-xl p-3 flex items-center gap-3 transition hover:border-rose-400';
  }
}

function editKas(d) {
  showToast('Sesuai ketentuan, transaksi kas tidak dapat diedit. Transaksi hanya dapat dibatalkan.', 'warning');
}

function saveKas() {
  var id = document.getElementById('kas-edit-id').value;
  if (id) {
    showToast('Transaksi kas tidak dapat diedit/diubah. Silakan batalkan transaksi jika terdapat kesalahan data.', 'warning');
    return;
  }

  var selSubKas = document.getElementById('kas-jenis-kas');
  var subKasVal = selSubKas ? selSubKas.value : '';

  var role = currentUser ? String(currentUser.role || '').toLowerCase().trim() : '';
  var isFullAdmin = (role === 'super admin' || role === 'ketua rt' || role === 'bendahara');

  if (!isFullAdmin) {
    if (role === 'seksi inventaris') {
      subKasVal = 'Inventaris';
    } else if (role === 'seksi sosial') {
      subKasVal = 'Sosial';
    } else if (role === 'seksi 17an') {
      subKasVal = '17an';
    } else {
      showToast('Anda tidak memiliki wewenang menginput transaksi kas', 'error');
      return;
    }
  }

  var jenis = document.querySelector('input[name="kas-jenis-transaksi"]:checked');
  var data  = {
    Tanggal        : document.getElementById('kas-tanggal').value,
    Jenis_Kas      : subKasVal,
    Jenis_Transaksi: jenis ? jenis.value : '',
    Kategori       : document.getElementById('kas-kategori').value,
    Deskripsi      : document.getElementById('kas-deskripsi').value,
    Jumlah         : document.getElementById('kas-jumlah').value,
    Referensi      : document.getElementById('kas-referensi').value,
    Petugas        : document.getElementById('kas-petugas').value
  };

  if (!data.Tanggal)        return showToast('Tanggal wajib diisi', 'error');
  if (!data.Jenis_Kas)      return showToast('Sub Kas wajib dipilih', 'error');
  if (!data.Jenis_Transaksi) return showToast('Jenis transaksi wajib dipilih', 'error');
  if (!data.Jumlah || Number(data.Jumlah) <= 0) return showToast('Jumlah harus berupa angka positif', 'error');

  var btn = document.getElementById('btn-save-kas');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyimpan transaksi...';
  }
  function resetBtn() {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
  }

  google.script.run
    .withSuccessHandler(function(res) {
      resetBtn();
      var r = JSON.parse(res);
      showToast(r.message, r.success ? 'success' : 'error');
      if (r.success) {
        clearKasCache();
        closeModal('modal-kas');
        loadSaldoKas();
        if (kasCurrentTab !== 'overview') loadKasSubKas(kasCurrentTab);
        else loadRekapKas();
      }
    })
    .withFailureHandler(function(e) {
      resetBtn();
      showToast(e.message, 'error');
    })
    .addKas(data);
}

function konfirmasiBatalkanKas(id, desc, jumlah) {
  var labelInfo = (desc || id) + (jumlah ? ' (' + formatRp(jumlah) + ')' : '');

  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'kas',
      tipeAksi: 'Pembatalan',
      idData: id,
      judulData: 'Pembatalan Kas: ' + labelInfo,
      onDirectExecute: function() {
        var alasan = prompt('Alasan pembatalan transaksi kas ' + labelInfo + ':\n(Catatan: Transaksi tidak dihapus permanen, riwayat tetap ada dengan label [Dibatalkan] dan saldo kas otomatis dikembalikan)');
        if (alasan === null) return;
        alasan = (alasan || '').trim();
        if (!alasan) {
          showToast('Alasan pembatalan wajib diisi!', 'warning');
          return;
        }
        showLoading('table-kas-subkas');
        google.script.run
          .withSuccessHandler(function(res) {
            var r = JSON.parse(res);
            if (r.success) clearKasCache();
            showToast(r.message, r.success ? 'success' : 'error');
            loadSaldoKas();
            if (kasCurrentTab !== 'overview') loadKasSubKas(kasCurrentTab);
            else loadRekapKas();
          })
          .withFailureHandler(function(e) { showToast(e.message, 'error'); })
          .batalkanKas(id, alasan);
      },
      onSubmitted: function() {
        showToast('Permohonan pembatalan transaksi telah dikirimkan ke Ketua RT / Super Admin', 'info');
      }
    });
  } else {
    var alasan = prompt('Alasan pembatalan transaksi kas ' + labelInfo + ':\n(Catatan: Transaksi tidak dihapus permanen, riwayat tetap ada dengan label [Dibatalkan] dan saldo kas otomatis dikembalikan)');
    if (alasan === null) return;
    alasan = (alasan || '').trim();
    if (!alasan) {
      showToast('Alasan pembatalan wajib diisi!', 'warning');
      return;
    }
    showLoading('table-kas-subkas');
    google.script.run
      .withSuccessHandler(function(res) {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        loadSaldoKas();
        if (kasCurrentTab !== 'overview') loadKasSubKas(kasCurrentTab);
        else loadRekapKas();
      })
      .withFailureHandler(function(e) { showToast(e.message, 'error'); })
      .batalkanKas(id, alasan);
  }
}

function hapusKas(id) {
  konfirmasiBatalkanKas(id, 'Transaksi Kas ID: ' + id, 0);
}

function cetakKasPDF() {
  var jenisKas = kasCurrentTab === 'overview' ? '' : kasCurrentTab;
  var jenisFil  = document.getElementById('filter-jenis-transaksi') ? document.getElementById('filter-jenis-transaksi').value : '';
  var startDate = document.getElementById('filter-kas-start') ? document.getElementById('filter-kas-start').value : '';
  var endDate   = document.getElementById('filter-kas-end') ? document.getElementById('filter-kas-end').value : '';

  var filter = {};
  if (jenisKas) filter.jenis_kas = jenisKas;
  if (jenisFil) filter.jenis_transaksi = jenisFil;
  if (startDate) filter.startDate = startDate;
  if (endDate) filter.endDate = endDate;

  showToast('Menyiapkan laporan PDF Kas ' + (jenisKas ? 'Sub-Kas ' + jenisKas : 'Semua Pos') + '...', 'info');

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && r.data && r.data.base64) {
          var byteCharacters = atob(r.data.base64);
          var byteNumbers = new Array(byteCharacters.length);
          for (var i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          var byteArray = new Uint8Array(byteNumbers);
          var blob = new Blob([byteArray], { type: 'application/pdf' });
          var fileURL = URL.createObjectURL(blob);
          var win = window.open(fileURL, '_blank');
          if (!win) {
            var a = document.createElement('a');
            a.href = fileURL;
            a.download = r.data.filename || 'Laporan_Kas_RT.pdf';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }
          showToast('Laporan PDF Kas berhasil diunduh', 'success');
        } else {
          showToast(r.message || 'Gagal menghasilkan PDF', 'error');
        }
      } catch(e) {
        showToast('Terjadi kesalahan memproses PDF: ' + e.message, 'error');
      }
    })
    .withFailureHandler(function(err) {
      showToast('Gagal cetak PDF: ' + (err.message || err), 'error');
    })
    .exportKasPDF(filter);
}

function previewJumlah(input) {
  var raw = String(input.value || '').replace(/[^\d]/g, '');
  var val = parseInt(raw, 10);
  var previewEl = document.getElementById('kas-jumlah-preview');
  if (previewEl) {
    previewEl.textContent = isNaN(val) || val <= 0 ? '' : 'Nominal: ' + formatRp(val);
  }
}

window.openModalTambahKas = openModalTambahKas;
window.openModalTambahKasSubKas = openModalTambahKasSubKas;
window.cetakKasPDF = cetakKasPDF;
window.konfirmasiBatalkanKas = konfirmasiBatalkanKas;
window.previewJumlah = previewJumlah;
window.editKas = editKas;
window.saveKas = saveKas;
window.hapusKas = hapusKas;

// ---- Auto-init when page shown ----
document.addEventListener('DOMContentLoaded', function() {
  // akan dipanggil oleh router saat halaman dibuka
});