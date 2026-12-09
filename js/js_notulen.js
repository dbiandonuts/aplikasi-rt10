var dataNotulenRaw = [];
var _daftarJenisRapatList = [
  'Rapat Bulanan',
  'Rapat Koordinasi Pengurus',
  'Musyawarah Warga',
  'Rapat Luar Biasa',
  'Rapat Darurat',
  'Rapat Panitia Kegiatan',
  'Lainnya'
];

function loadDaftarJenisRapat() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    updateJenisRapatDropdowns();
    return;
  }
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && Array.isArray(r.data) && r.data.length > 0) {
          _daftarJenisRapatList = r.data;
          updateJenisRapatDropdowns();
        }
      } catch(e) {}
    })
    .getDaftarJenisRapat();
}

function updateJenisRapatDropdowns() {
  var filterSel = document.getElementById('filter-notulen-jenis');
  if (filterSel) {
    var cur = filterSel.value;
    filterSel.innerHTML = '<option value="Semua">Semua Jenis Rapat</option>' +
      _daftarJenisRapatList.map(function(j) {
        return '<option value="' + esc(j) + '"' + (j === cur ? ' selected' : '') + '>' + esc(j) + '</option>';
      }).join('');
  }

  var formSel = document.getElementById('form-notulen-jenis');
  if (formSel) {
    var curF = formSel.value || _daftarJenisRapatList[0];
    formSel.innerHTML = _daftarJenisRapatList.map(function(j) {
      return '<option value="' + esc(j) + '"' + (j === curF ? ' selected' : '') + '>' + esc(j) + '</option>';
    }).join('');
  }
}

function openModalKelolaJenisRapat() {
  if (typeof window.isKetuaOrSuperAdmin === 'function' && !window.isKetuaOrSuperAdmin()) {
    return showToast('Akses ditolak: Hanya Ketua RT dan Super Admin yang berhak mengelola master jenis rapat', 'error');
  }
  safeVal('inp-tambah-jenis-rapat', '');
  if (_daftarJenisRapatList.length === 0) {
    loadDaftarJenisRapat();
  }
  renderDaftarJenisRapatListUI();
  openModal('modal-kelola-jenis-rapat');
  setTimeout(function() {
    var inp = document.getElementById('inp-tambah-jenis-rapat');
    if (inp) inp.focus();
  }, 100);
}

function renderDaftarJenisRapatListUI() {
  var container = document.getElementById('list-kelola-jenis-rapat-container');
  if (!container) return;
  if (!_daftarJenisRapatList || _daftarJenisRapatList.length === 0) {
    container.innerHTML = '<div class="p-4 text-center text-gray-400 text-xs">Belum ada jenis rapat</div>';
    return;
  }
  var html = '';
  _daftarJenisRapatList.forEach(function(item, idx) {
    html += '<div class="p-3 flex items-center justify-between hover:bg-gray-50 transition gap-2">' +
      '<div class="flex items-center gap-2.5">' +
      '  <span class="w-6 h-6 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs">' + (idx + 1) + '</span>' +
      '  <span class="font-semibold text-gray-800 text-xs">' + esc(item) + '</span>' +
      '</div>' +
      '<div class="flex items-center gap-1.5">' +
      '  <button type="button" onclick="editJenisRapatItem(' + idx + ')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Edit Jenis Rapat"><i class="fa fa-edit"></i> Edit</button>' +
      '  <button type="button" onclick="hapusJenisRapatItem(' + idx + ')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Hapus Jenis Rapat"><i class="fa fa-trash"></i> Hapus</button>' +
      '</div>' +
      '</div>';
  });
  container.innerHTML = html;
}

function tambahJenisRapatBaru() {
  var inp = document.getElementById('inp-tambah-jenis-rapat');
  var val = inp ? inp.value.trim() : '';
  if (!val) return showToast('Ketik nama jenis rapat terlebih dahulu', 'warning');
  if (_daftarJenisRapatList.some(function(item) { return item.toLowerCase() === val.toLowerCase(); })) {
    return showToast('Jenis rapat "' + val + '" sudah ada di daftar', 'warning');
  }
  _daftarJenisRapatList.push(val);
  inp.value = '';
  renderDaftarJenisRapatListUI();
  updateJenisRapatDropdowns();
  saveDaftarJenisRapatKeServer();
}

function editJenisRapatItem(idx) {
  var currentVal = _daftarJenisRapatList[idx];
  var baru = prompt('Ubah nama jenis rapat:', currentVal);
  if (baru === null) return;
  baru = baru.trim();
  if (!baru) return showToast('Nama jenis rapat tidak boleh kosong', 'warning');
  if (baru !== currentVal) {
    _daftarJenisRapatList[idx] = baru;
    renderDaftarJenisRapatListUI();
    updateJenisRapatDropdowns();
    saveDaftarJenisRapatKeServer();
  }
}

function hapusJenisRapatItem(idx) {
  var nama = _daftarJenisRapatList[idx];
  if (!confirm('Hapus jenis rapat "' + nama + '" dari pilihan notulen?')) return;
  _daftarJenisRapatList.splice(idx, 1);
  renderDaftarJenisRapatListUI();
  updateJenisRapatDropdowns();
  saveDaftarJenisRapatKeServer();
}

function resetJenisRapatKeDefault() {
  if (!confirm('Kembalikan daftar jenis rapat ke preset standar?')) return;
  _daftarJenisRapatList = [
    'Rapat Bulanan',
    'Rapat Koordinasi Pengurus',
    'Musyawarah Warga',
    'Rapat Luar Biasa',
    'Rapat Darurat',
    'Rapat Panitia Kegiatan',
    'Lainnya'
  ];
  renderDaftarJenisRapatListUI();
  updateJenisRapatDropdowns();
  saveDaftarJenisRapatKeServer();
}

function saveDaftarJenisRapatKeServer() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) return;
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) showToast(r.message || 'Jenis rapat berhasil diperbarui', 'success');
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      showToast('Gagal menyimpan: ' + err.message, 'error');
    })
    .simpanDaftarJenisRapat(_daftarJenisRapatList);
}

function initNotulenPage() {
  try {
    var canManage = window.canUserManageModule ? window.canUserManageModule('notulen') : (typeof hasAccess === 'function' ? hasAccess('notulen', 'add') : true);
    if (!canManage) {
      safeHide('div-btn-tambah-notulen');
    }
    // Proteksi tombol kelola jenis rapat: hanya untuk Ketua RT dan Super Admin
    var isAuthManage = (typeof window.isKetuaOrSuperAdmin === 'function') ? window.isKetuaOrSuperAdmin() : false;
    if (!isAuthManage) {
      safeHide('btn-kelola-jenis-rapat');
      safeHide('btn-kelola-jenis-rapat-modal');
    } else {
      safeShow('btn-kelola-jenis-rapat');
      safeShow('btn-kelola-jenis-rapat-modal');
    }

    // Set default filter bulan dan tahun berjalan
    var curD = new Date();
    var selBln = document.getElementById('filter-notulen-bulan');
    if (selBln && !selBln.value) {
      selBln.value = String(curD.getMonth() + 1);
    }
  } catch(e) {}
  loadDaftarJenisRapat();
  loadNotulenData();
}

function loadNotulenData() {
  var container = document.getElementById('list-notulen-container');
  if (container) container.innerHTML = '<div class="text-center py-12"><div class="spinner"></div></div>';

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          dataNotulenRaw = r.data || [];
          var totN = dataNotulenRaw.length;
          var bulN = dataNotulenRaw.filter(function(n){ return (n.Jenis_Rapat || '').toLowerCase().includes('bulan'); }).length;
          var khsN = totN - bulN;
          if (document.getElementById('stat-notulen-total')) safeText('stat-notulen-total', totN + ' Notulen');
          if (document.getElementById('stat-notulen-bulanan')) safeText('stat-notulen-bulanan', bulN + ' Kali');
          if (document.getElementById('stat-notulen-khusus')) safeText('stat-notulen-khusus', khsN + ' Kali');
          var selBln = document.getElementById('filter-notulen-bulan');
          if (selBln && !selBln.value) {
            selBln.value = String(new Date().getMonth() + 1);
          }
          setupFilterTahunNotulen();
          filterNotulen();
        }
      } catch(e) {}
    })
    .getAllNotulen();
}

function parseNotulenDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val;
  var str = String(val).trim();
  if (!str || str === '-') return null;
  if (str.indexOf('/') !== -1) {
    var p = str.split('/');
    if (p.length === 3) {
      return new Date(parseInt(p[2], 10), parseInt(p[1], 10) - 1, parseInt(p[0], 10));
    }
  }
  var d = new Date(str);
  if (!isNaN(d.getTime())) return d;
  if (str.indexOf('-') !== -1) {
    var p2 = str.split('-');
    if (p2.length >= 3) {
      return new Date(parseInt(p2[0], 10), parseInt(p2[1], 10) - 1, parseInt(p2[2], 10));
    }
  }
  return null;
}

function setupFilterTahunNotulen() {
  var sel = document.getElementById('filter-notulen-tahun');
  if (!sel) return;
  var currentYear = new Date().getFullYear();
  var currentThnVal = sel.value || String(currentYear);
  var years = [currentYear];

  dataNotulenRaw.forEach(function(item) {
    if (item.Tanggal) {
      var d = parseNotulenDate(item.Tanggal);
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

function renderNotulenList(list) {
  var container = document.getElementById('list-notulen-container');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="card text-center py-12 text-gray-400">' +
                          '<i class="fa fa-book text-4xl mb-3 text-gray-300"></i>' +
                          '<p class="text-sm">Belum ada catatan notulen rapat.</p>' +
                          '</div>';
    return;
  }

  var canEdit = hasAccess('notulen', 'edit');
  var canDelete = hasAccess('notulen', 'delete');

  container.innerHTML = list.map(function(item) {
    var aksiBtns = '';
    if (canEdit) {
      aksiBtns += '<button onclick="editNotulen(\'' + item.ID_Notulen + '\')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800"><i class="fa fa-edit"></i> Edit</button> ';
    }
    if (canDelete) {
      aksiBtns += '<button onclick="hapusNotulen(\'' + item.ID_Notulen + '\')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800"><i class="fa fa-trash"></i></button>';
    }

    return '<div class="card p-5 border border-gray-100 hover:shadow-sm transition">' +
           '<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 border-b border-gray-100 mb-3">' +
           '<div>' +
           '<div class="flex items-center gap-2 mb-1">' +
           '<span class="badge badge-primary">' + (item.Jenis_Rapat || 'Bulanan') + '</span>' +
           '<span class="text-xs text-gray-500 font-medium"><i class="fa fa-calendar-alt mr-1"></i>' + formatTgl(item.Tanggal) + '</span>' +
           '<span class="text-xs text-gray-400">&bull; Lokasi: ' + (item.Lokasi || 'Balai Warga') + '</span>' +
           '</div>' +
           '<h3 class="font-bold text-gray-800 text-base">' + (item.Agenda || 'Rapat RT') + '</h3>' +
           '<p class="text-xs text-gray-500">Pimpinan: <span class="font-semibold text-gray-700">' + (item.Pimpinan || '-') + '</span> | Hadir: <span class="text-gray-700">' + (item.Peserta || '-') + '</span></p>' +
           '</div>' +
           '<div class="flex gap-1.5 items-center flex-wrap">' +
           '<button type="button" onclick="cetakDaftarHadirNotulenById(\'' + item.ID_Notulen + '\')" class="btn btn-sm btn-secondary text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-xs flex items-center gap-1 font-semibold cursor-pointer" title="Cetak Lembar Daftar Hadir Rapat (PDF)"><i class="fa fa-print text-indigo-600"></i> Cetak Presensi</button>' +
           aksiBtns +
           '</div>' +
           '</div>' +

           '<div class="text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-line mb-4">' + (item.Isi_Notulen || '') + '</div>' +

           '<div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-gray-100 text-xs">' +
           '<div class="p-3 bg-emerald-50/70 border border-emerald-100 rounded-xl">' +
           '<p class="font-bold text-emerald-900 mb-1 flex items-center gap-1"><i class="fa fa-check-circle text-emerald-600"></i> Keputusan Rapat:</p>' +
           '<p class="text-emerald-800 whitespace-pre-line">' + (item.Keputusan || '-') + '</p>' +
           '</div>' +
           '<div class="p-3 bg-blue-50/70 border border-blue-100 rounded-xl">' +
           '<p class="font-bold text-blue-900 mb-1 flex items-center gap-1"><i class="fa fa-tasks text-blue-600"></i> Tindak Lanjut (Action Items):</p>' +
           '<p class="text-blue-800 whitespace-pre-line">' + (item.Tindak_Lanjut || '-') + '</p>' +
           '</div>' +
           '</div>' +
           '</div>';
  }).join('');
}

function filterNotulen() {
  var q = (safeVal('filter-notulen-search') || '').toLowerCase().trim();
  var jn = safeVal('filter-notulen-jenis');
  var bln = safeVal('filter-notulen-bulan');
  var thn = safeVal('filter-notulen-tahun');

  var filtered = dataNotulenRaw.filter(function(item) {
    var matchQ = !q || (item.Agenda && item.Agenda.toLowerCase().includes(q)) ||
                       (item.Keputusan && item.Keputusan.toLowerCase().includes(q)) ||
                       (item.Pimpinan && item.Pimpinan.toLowerCase().includes(q));
    var matchJn = (jn === 'Semua') || item.Jenis_Rapat === jn;

    var d = parseNotulenDate(item.Tanggal);
    var itemBln = d ? (d.getMonth() + 1) : null;
    var itemThn = d ? d.getFullYear() : null;

    var matchBln = !bln || (itemBln === parseInt(bln, 10));
    var matchThn = !thn || (itemThn === parseInt(thn, 10));

    return matchQ && matchJn && matchBln && matchThn;
  });

  renderNotulenList(filtered);
}

function openModalTambahNotulen() {
  safeText('modal-notulen-title', 'Catat Hasil Rapat RT');
  safeVal('form-notulen-id', '');
  safeVal('form-notulen-jenis', 'Bulanan');
  safeVal('form-notulen-tgl', todayInput());
  safeVal('form-notulen-pimpinan', appConfig.nama_ketua_rt || (currentUser ? currentUser.nama : ''));
  safeVal('form-notulen-lokasi', 'Balai Warga RT');
  safeVal('form-notulen-agenda', '');
  safeVal('form-notulen-peserta', '');
  safeVal('form-notulen-isi', '');
  safeVal('form-notulen-keputusan', '');
  safeVal('form-notulen-tindaklanjut', '');
  openModal('modal-notulen');
}

function editNotulen(id) {
  var item = dataNotulenRaw.find(function(n) { return n.ID_Notulen === id; });
  if (!item) return;

  safeText('modal-notulen-title', 'Edit Notulen: ' + item.Agenda);
  safeVal('form-notulen-id', item.ID_Notulen);
  safeVal('form-notulen-jenis', item.Jenis_Rapat || 'Bulanan');
  safeVal('form-notulen-tgl', item.Tanggal ? formatTgl(item.Tanggal) : '');
  safeVal('form-notulen-pimpinan', item.Pimpinan || '');
  safeVal('form-notulen-lokasi', item.Lokasi || '');
  safeVal('form-notulen-agenda', item.Agenda || '');
  safeVal('form-notulen-peserta', item.Peserta || '');
  safeVal('form-notulen-isi', item.Isi_Notulen || '');
  safeVal('form-notulen-keputusan', item.Keputusan || '');
  safeVal('form-notulen-tindaklanjut', item.Tindak_Lanjut || '');
  openModal('modal-notulen');
}

function simpanNotulen() {
  var id = safeVal('form-notulen-id');
  var jenis = safeVal('form-notulen-jenis');
  var tgl = safeVal('form-notulen-tgl');
  var pimpinan = safeVal('form-notulen-pimpinan').trim();
  var agenda = safeVal('form-notulen-agenda').trim();

  if (!pimpinan) { showToast('Pimpinan rapat wajib diisi', 'error'); return; }
  if (!agenda) { showToast('Agenda rapat wajib diisi', 'error'); return; }

  var btn = document.getElementById('btn-save-notulen');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyimpan notulen...';
  }
  function resetBtn() {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = origHtml;
    }
  }

  var payload = {
    Jenis_Rapat: jenis,
    Tanggal: tgl ? formatTgl(tgl) : todayString(),
    Lokasi: safeVal('form-notulen-lokasi'),
    Pimpinan: pimpinan,
    Agenda: agenda,
    Peserta: safeVal('form-notulen-peserta'),
    Isi_Notulen: safeVal('form-notulen-isi'),
    Keputusan: safeVal('form-notulen-keputusan'),
    Tindak_Lanjut: safeVal('form-notulen-tindaklanjut')
  };

  if (id) {
    if (typeof handleActionWithApproval === 'function') {
      handleActionWithApproval({
        modul: 'notulen',
        tipeAksi: 'Edit',
        idData: id,
        judulData: 'Notulen: ' + agenda + ' (' + jenis + ')',
        dataBaru: payload,
        onDirectExecute: function() {
          google.script.run
            .withSuccessHandler(onSaved)
            .withFailureHandler(function(err) {
              resetBtn();
              showToast('Gagal menyimpan notulen: ' + ((err && err.message) ? err.message : err), 'error');
            })
            .updateNotulen(id, payload);
        },
        onSubmitted: function() {
          resetBtn();
          closeModal('modal-notulen');
        }
      });
      return;
    }
  }

  var runner = id
    ? google.script.run.withSuccessHandler(onSaved).withFailureHandler(function(err) {
        resetBtn();
        showToast('Gagal menyimpan notulen: ' + ((err && err.message) ? err.message : err), 'error');
      }).updateNotulen(id, payload)
    : google.script.run.withSuccessHandler(onSaved).withFailureHandler(function(err) {
        resetBtn();
        showToast('Gagal menyimpan notulen: ' + ((err && err.message) ? err.message : err), 'error');
      }).addNotulen(payload);

  function onSaved(res) {
    resetBtn();
    try {
      var r = JSON.parse(res);
      showToast(r.message, r.success ? 'success' : 'error');
      if (r.success) {
        closeModal('modal-notulen');
        loadNotulenData();
      }
    } catch(e){}
  }
}

function hapusNotulen(id) {
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'notulen',
      tipeAksi: 'Hapus',
      idData: id,
      judulData: 'Notulen Rapat ID: ' + id,
      onDirectExecute: function() {
        confirmDelete('Hapus berkas notulen ini?', function() {
          google.script.run
            .withSuccessHandler(function(res) {
              try {
                var r = JSON.parse(res);
                showToast(r.message, r.success ? 'success' : 'error');
                if (r.success) loadNotulenData();
              } catch(e){}
            })
            .deleteNotulen(id);
        });
      }
    });
    return;
  }

  confirmDelete('Hapus berkas notulen ini?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) loadNotulenData();
        } catch(e){}
      })
      .deleteNotulen(id);
  });
}

// ── CETAK DAFTAR HADIR RAPAT WARGA (PDF) ────────────────────
function openModalCetakDaftarHadirNotulen(idNotulen) {
  if (typeof google === 'undefined' || !google.script || !google.script.run) return;

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          renderLembarDaftarHadirPDF(r.data);
          openModal('modal-pdf-daftar-hadir-notulen');
        } else {
          showToast(r ? r.message : 'Gagal memuat data daftar hadir', 'error');
        }
      } catch(e) {
        showToast('Format data tidak sesuai', 'error');
      }
    })
    .withFailureHandler(function(err) {
      showToast(err.message, 'error');
    })
    .exportDaftarHadirRapatPDF(idNotulen || '');
}

function cetakDaftarHadirNotulenById(idNotulen) {
  openModalCetakDaftarHadirNotulen(idNotulen);
}

function renderLembarDaftarHadirPDF(data) {
  var cfg = data.config || {};
  var notulen = data.notulen || {};
  var warga = data.warga || [];

  // Set Kop Surat
  safeText('dh-kop-rt', cfg.nama_rt || '10');
  safeText('dh-kop-rw', cfg.nama_rw || '06');
  safeText('dh-kop-kelurahan', (cfg.kelurahan || 'Desa Kalinegoro').toUpperCase());
  safeText('dh-kop-kecamatan', (cfg.kecamatan || 'Kecamatan Mertoyudan').toUpperCase());
  safeText('dh-kop-kota', (cfg.kota || 'Kabupaten Magelang').toUpperCase());
  safeText('dh-kop-provinsi', (cfg.provinsi || 'Jawa Tengah').toUpperCase());
  safeText('dh-kop-kodepos', cfg.kode_pos || '56172');

  // Set Metadata Default
  var agendaVal = notulen.Agenda || 'Musyawarah Warga & Evaluasi Berkala RT 10';
  var tglVal = notulen.Tanggal ? formatTgl(notulen.Tanggal) : todayString();
  var tempatVal = notulen.Lokasi || 'Balai Pertemuan Warga RT 10';
  var pimpinanVal = notulen.Pimpinan || (cfg.nama_ketua_rt || 'Ketua RT 10');

  safeVal('pdf-input-agenda', agendaVal);
  safeVal('pdf-input-waktu', tglVal);
  safeVal('pdf-input-tempat', tempatVal);
  safeVal('pdf-input-pimpinan', pimpinanVal);

  updateLiveDaftarHadirHeader();

  safeText('dh-sign-ketua', cfg.nama_ketua_rt || 'Ketua RT');
  safeText('dh-sign-tanggal', todayString());
  safeText('dh-sign-notulis', pimpinanVal);

  // Render Tabel Peserta
  var tbody = document.getElementById('dh-tbody-peserta');
  if (!tbody) return;

  if (warga.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-gray-400 italic">Belum ada data warga terdaftar.</td></tr>';
    return;
  }

  var html = '';
  warga.forEach(function(w, idx) {
    var nomor = idx + 1;
    var isOdd = (nomor % 2 === 1);

    // Format silang tanda tangan ganjil (kiri) / genap (kanan)
    var ttdCell = '';
    if (isOdd) {
      ttdCell = '<div class="text-left font-mono font-bold pl-3 text-[11px]">' + nomor + '. ....................</div>';
    } else {
      ttdCell = '<div class="text-right font-mono font-bold pr-6 text-[11px]">' + nomor + '. ....................</div>';
    }

    var rowBg = (idx % 2 === 1) ? 'bg-slate-50/50' : 'bg-white';

    html += '<tr class="border-b border-gray-300 ' + rowBg + '">' +
      '<td class="border border-gray-400 py-2 px-2 text-center font-bold text-gray-800">' + nomor + '</td>' +
      '<td class="border border-gray-400 py-2 px-3 font-bold text-gray-900">' + (w.nama_kepala || '-') + '</td>' +
      '<td class="border border-gray-400 py-2 px-3 text-center font-mono font-semibold text-gray-700">' + (w.no_rumah || '-') + '</td>' +
      '<td class="border border-gray-400 py-2 px-3">' + ttdCell + '</td>' +
      '</tr>';
  });

  tbody.innerHTML = html;
}

function updateLiveDaftarHadirHeader() {
  safeText('dh-label-agenda', safeVal('pdf-input-agenda') || 'Musyawarah Warga RT 10');
  safeText('dh-label-tanggal', safeVal('pdf-input-waktu') || todayString());
  safeText('dh-label-tempat', safeVal('pdf-input-tempat') || 'Balai Pertemuan Warga');
  safeText('dh-label-pimpinan', safeVal('pdf-input-pimpinan') || 'Ketua RT');
  safeText('dh-sign-notulis', safeVal('pdf-input-pimpinan') || '( ........................................ )');
}

function exportNotulenPDF() {
  var btn = document.getElementById('btn-export-notulen-pdf');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...'; }

  var filter = {
    jenis : safeVal('filter-notulen-jenis') || 'Semua',
    bulan : safeVal('filter-notulen-bulan'),
    tahun : safeVal('filter-notulen-tahun')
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
          a.download = r.data.filename || 'Rekap_Notulen_Rapat_RT.pdf';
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

        showToast('Rekapitulasi notulen rapat PDF berhasil dibuat', 'success');
      } catch(e) {
        showToast('Gagal memproses file PDF', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast('Gagal membuat PDF: ' + (err.message || err), 'error');
    })
    .exportNotulenPDF(filter);
}