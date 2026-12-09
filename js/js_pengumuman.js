var dataPengumumanRaw = [];
var _daftarKategoriPengumumanList = ['Umum', 'Kegiatan', 'Penting', 'Kerja Bakti', 'Keamanan & Ronda', 'Sosial & Warga', 'Darurat', 'Lainnya'];

function loadDaftarKategoriPengumuman() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    updateKategoriPengumumanDropdowns();
    return;
  }
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && Array.isArray(r.data) && r.data.length > 0) {
          _daftarKategoriPengumumanList = r.data;
          updateKategoriPengumumanDropdowns();
        }
      } catch(e) {}
    })
    .getDaftarKategoriPengumuman();
}

function updateKategoriPengumumanDropdowns() {
  var filterSel = document.getElementById('filter-pengumuman-kategori');
  if (filterSel) {
    var cur = filterSel.value;
    filterSel.innerHTML = '<option value="Semua">Semua Kategori</option>' +
      _daftarKategoriPengumumanList.map(function(k) {
        return '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(k) + '</option>';
      }).join('');
  }

  var formSel = document.getElementById('form-pengumuman-kategori');
  if (formSel) {
    var curF = formSel.value || _daftarKategoriPengumumanList[0];
    formSel.innerHTML = _daftarKategoriPengumumanList.map(function(k) {
      return '<option value="' + esc(k) + '"' + (k === curF ? ' selected' : '') + '>' + esc(k) + '</option>';
    }).join('');
  }
}

function openModalKelolaKategoriPengumuman() {
  var isLeader = window.isKetuaOrSuperAdmin ? window.isKetuaOrSuperAdmin() : false;
  if (!isLeader) {
    return showToast('Akses ditolak: Hanya Ketua RT dan Super Admin yang berhak mengelola kategori pengumuman', 'error');
  }

  safeVal('inp-tambah-kategori-pengumuman', '');
  if (_daftarKategoriPengumumanList.length === 0) {
    loadDaftarKategoriPengumuman();
  }
  renderDaftarKategoriPengumumanListUI();
  openModal('modal-kelola-kategori-pengumuman');
  setTimeout(function() {
    var inp = document.getElementById('inp-tambah-kategori-pengumuman');
    if (inp) inp.focus();
  }, 100);
}

function renderDaftarKategoriPengumumanListUI() {
  var container = document.getElementById('list-kelola-kategori-pengumuman-container');
  if (!container) return;
  if (!_daftarKategoriPengumumanList || _daftarKategoriPengumumanList.length === 0) {
    container.innerHTML = '<div class="p-4 text-center text-gray-400 text-xs">Belum ada daftar kategori</div>';
    return;
  }
  var html = '';
  _daftarKategoriPengumumanList.forEach(function(item, idx) {
    html += '<div class="p-3 flex items-center justify-between hover:bg-gray-50 transition gap-2">' +
      '<div class="flex items-center gap-2.5">' +
      '  <span class="w-6 h-6 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs">' + (idx + 1) + '</span>' +
      '  <span class="font-semibold text-gray-800 text-xs">' + esc(item) + '</span>' +
      '</div>' +
      '<div class="flex items-center gap-1.5">' +
      '  <button type="button" onclick="editKategoriPengumumanItem(' + idx + ')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Edit Kategori"><i class="fa fa-edit"></i> Edit</button>' +
      '  <button type="button" onclick="hapusKategoriPengumumanItem(' + idx + ')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Hapus Kategori"><i class="fa fa-trash"></i> Hapus</button>' +
      '</div>' +
      '</div>';
  });
  container.innerHTML = html;
}

function tambahKategoriPengumumanBaru() {
  var inp = document.getElementById('inp-tambah-kategori-pengumuman');
  var val = inp ? inp.value.trim() : '';
  if (!val) return showToast('Ketik nama kategori terlebih dahulu', 'warning');
  if (_daftarKategoriPengumumanList.some(function(item) { return item.toLowerCase() === val.toLowerCase(); })) {
    return showToast('Kategori "' + val + '" sudah ada di daftar', 'warning');
  }
  _daftarKategoriPengumumanList.push(val);
  inp.value = '';
  renderDaftarKategoriPengumumanListUI();
  updateKategoriPengumumanDropdowns();
  saveDaftarKategoriPengumumanKeServer();
}

function editKategoriPengumumanItem(idx) {
  var currentVal = _daftarKategoriPengumumanList[idx];
  var baru = prompt('Ubah nama kategori pengumuman:', currentVal);
  if (baru === null) return;
  baru = baru.trim();
  if (!baru) return showToast('Nama kategori tidak boleh kosong', 'warning');
  if (baru !== currentVal) {
    _daftarKategoriPengumumanList[idx] = baru;
    renderDaftarKategoriPengumumanListUI();
    updateKategoriPengumumanDropdowns();
    saveDaftarKategoriPengumumanKeServer();
  }
}

function hapusKategoriPengumumanItem(idx) {
  var nama = _daftarKategoriPengumumanList[idx];
  if (!confirm('Hapus kategori "' + nama + '" dari pilihan pengumuman?')) return;
  _daftarKategoriPengumumanList.splice(idx, 1);
  renderDaftarKategoriPengumumanListUI();
  updateKategoriPengumumanDropdowns();
  saveDaftarKategoriPengumumanKeServer();
}

function resetKategoriPengumumanKeDefault() {
  if (!confirm('Kembalikan daftar kategori pengumuman ke preset standar?')) return;
  _daftarKategoriPengumumanList = ['Umum', 'Kegiatan', 'Penting', 'Kerja Bakti', 'Keamanan & Ronda', 'Sosial & Warga', 'Darurat', 'Lainnya'];
  renderDaftarKategoriPengumumanListUI();
  updateKategoriPengumumanDropdowns();
  saveDaftarKategoriPengumumanKeServer();
}

function saveDaftarKategoriPengumumanKeServer() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) return;
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) showToast(r.message || 'Kategori pengumuman berhasil diperbarui', 'success');
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      showToast('Gagal menyimpan: ' + err.message, 'error');
    })
    .simpanDaftarKategoriPengumuman(_daftarKategoriPengumumanList);
}

function initPengumumanPage() {
  if (!hasAccess('pengumuman', 'add')) {
    safeHide('div-btn-tambah-pengumuman');
  }
  // Tombol Kelola Kategori Pengumuman HANYA untuk Ketua RT dan Super Admin (disembunyikan untuk warga & pengurus lain)
  var isLeader = window.isKetuaOrSuperAdmin ? window.isKetuaOrSuperAdmin() : false;
  if (!isLeader) {
    safeHide('btn-kelola-kategori-pengumuman');
    safeHide('btn-kelola-kategori-pengumuman-modal');
  } else {
    safeShow('btn-kelola-kategori-pengumuman');
    safeShow('btn-kelola-kategori-pengumuman-modal');
  }

  // Set default filter bulan dan tahun berjalan
  var curD = new Date();
  var selBln = document.getElementById('filter-pengumuman-bulan');
  if (selBln && !selBln.value) {
    selBln.value = String(curD.getMonth() + 1);
  }

  loadDaftarKategoriPengumuman();
  loadPengumumanData();
}

function loadPengumumanData() {
  var container = document.getElementById('list-pengumuman-container');
  if (container) container.innerHTML = '<div class="text-center py-12"><div class="spinner"></div></div>';

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          dataPengumumanRaw = r.data || [];
          var totP = dataPengumumanRaw.length;
          var aktP = dataPengumumanRaw.filter(function(p){ return (p.Status || 'Aktif') === 'Aktif'; }).length;
          var pntP = dataPengumumanRaw.filter(function(p){
            var kat = (p.Kategori || '').toLowerCase();
            return kat.includes('penting') || kat.includes('kegiatan') || kat.includes('darurat');
          }).length;
          if (document.getElementById('stat-pengumuman-total')) safeText('stat-pengumuman-total', totP + ' Informasi');
          if (document.getElementById('stat-pengumuman-aktif')) safeText('stat-pengumuman-aktif', aktP + ' Tayang');
          if (document.getElementById('stat-pengumuman-penting')) safeText('stat-pengumuman-penting', pntP + ' Informasi');
          var selBln = document.getElementById('filter-pengumuman-bulan');
          if (selBln && !selBln.value) {
            selBln.value = String(new Date().getMonth() + 1);
          }
          setupFilterTahunPengumuman();
          filterPengumuman();
        }
      } catch(e) {}
    })
    .getAllPengumuman();
}

function parsePengumumanDate(val) {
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

function setupFilterTahunPengumuman() {
  var sel = document.getElementById('filter-pengumuman-tahun');
  if (!sel) return;
  var currentYear = new Date().getFullYear();
  var currentThnVal = sel.value || String(currentYear);
  var years = [currentYear];

  dataPengumumanRaw.forEach(function(item) {
    if (item.Tgl_Buat) {
      var d = parsePengumumanDate(item.Tgl_Buat);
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

function renderPengumumanList(list) {
  var container = document.getElementById('list-pengumuman-container');
  if (!container) return;

  var filterStatus = safeVal('filter-pengumuman-status') || 'Ditayangkan';
  var displayList = list;

  if (filterStatus === 'Ditayangkan') {
    displayList = list.filter(function(i) {
      if (typeof i.is_tayang !== 'undefined') return i.is_tayang;
      var isT = (i.Status === 'Ditayangkan' || i.Status === 'Aktif' || !i.Status);
      if (!isT) return false;
      if (i.Tgl_Expire) {
        var exp = new Date(i.Tgl_Expire);
        if (!isNaN(exp.getTime()) && new Date().getTime() > (exp.getTime() + 86399000)) return false;
      }
      return true;
    });
  } else if (filterStatus === 'Tidak Ditayangkan') {
    displayList = list.filter(function(i) {
      if (typeof i.is_tayang !== 'undefined') return !i.is_tayang;
      var isT = (i.Status === 'Ditayangkan' || i.Status === 'Aktif' || !i.Status);
      if (!isT) return true;
      if (i.Tgl_Expire) {
        var exp = new Date(i.Tgl_Expire);
        if (!isNaN(exp.getTime()) && new Date().getTime() > (exp.getTime() + 86399000)) return true;
      }
      return false;
    });
  }

  if (!displayList || displayList.length === 0) {
    container.innerHTML = '<div class="card text-center py-12 text-gray-400">' +
                          '<i class="fa fa-bullhorn text-4xl mb-3 text-gray-300"></i>' +
                          '<p class="text-sm">Tidak ada pengumuman yang sesuai dengan filter.</p>' +
                          '</div>';
    return;
  }

  var canEdit = hasAccess('pengumuman', 'edit');
  var canDelete = hasAccess('pengumuman', 'delete');

  container.innerHTML = displayList.map(function(item) {
    var isPenting = (item.Kategori === 'Penting');
    var borderClass = isPenting ? 'border-l-4 border-amber-500 bg-amber-50/20' : 'border border-gray-100 bg-white';
    var badgeKategori = isPenting ? 'badge-orange' : 'badge-primary';

    var isExpired = item.is_expired;
    if (typeof isExpired === 'undefined' && item.Tgl_Expire) {
      var dExp = new Date(item.Tgl_Expire);
      if (!isNaN(dExp.getTime())) isExpired = (new Date() > dExp);
    }

    var isTayang = item.is_tayang;
    if (typeof isTayang === 'undefined') {
      isTayang = (item.Status === 'Ditayangkan' || item.Status === 'Aktif' || !item.Status) && !isExpired;
    }

    var badgeStatus = '';
    if (isExpired) {
      badgeStatus = '<span class="badge badge-red flex items-center gap-1"><i class="fa fa-clock"></i> Kedaluwarsa</span> <span class="badge badge-gray">Tidak Ditayangkan</span>';
    } else if (isTayang) {
      badgeStatus = '<span class="badge badge-green flex items-center gap-1"><i class="fa fa-broadcast-tower"></i> Ditayangkan</span>';
    } else {
      badgeStatus = '<span class="badge badge-gray">Tidak Ditayangkan</span>';
    }

    var aksiBtns = '';
    if (canEdit) {
      aksiBtns += '<button onclick="editPengumuman(\'' + item.ID_Pengumuman + '\')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800" title="Edit"><i class="fa fa-edit"></i> Edit</button> ';
    }
    if (canDelete) {
      aksiBtns += '<button onclick="hapusPengumuman(\'' + item.ID_Pengumuman + '\')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800" title="Hapus"><i class="fa fa-trash"></i></button>';
    }

    return '<div class="card ' + borderClass + ' p-5 rounded-2xl shadow-sm">' +
           '<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3">' +
           '<div class="flex items-center gap-2 flex-wrap">' +
           '<span class="badge ' + badgeKategori + '">' + (item.Kategori || 'Umum') + '</span>' +
           badgeStatus +
           '<span class="text-xs text-gray-400"><i class="fa fa-calendar-alt mr-1"></i>' + formatTgl(item.Tgl_Buat) + '</span>' +
           (item.Tgl_Expire ? '<span class="text-xs ' + (isExpired ? 'text-rose-600 font-bold' : 'text-rose-500') + '"><i class="fa fa-hourglass-end mr-1"></i>Berlaku s/d ' + formatTgl(item.Tgl_Expire) + '</span>' : '') +
           '</div>' +
           (aksiBtns ? '<div class="flex gap-1">' + aksiBtns + '</div>' : '') +
           '</div>' +
           '<h3 class="text-lg font-bold text-gray-800 mb-2">' + (item.Judul || '') + '</h3>' +
           '<div class="text-xs sm:text-sm text-gray-600 leading-relaxed whitespace-pre-line mb-4">' + (item.Isi || '') + '</div>' +
           '<div class="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-400">' +
           '<span>Penulis: <span class="font-medium text-gray-700">' + (item.Penulis || 'Pengurus RT') + '</span></span>' +
           '<span>ID: ' + item.ID_Pengumuman + '</span>' +
           '</div>' +
           '</div>';
  }).join('');
}

function filterPengumuman() {
  var q = (safeVal('filter-pengumuman-search') || '').toLowerCase().trim();
  var kat = safeVal('filter-pengumuman-kategori');
  var bln = safeVal('filter-pengumuman-bulan');
  var thn = safeVal('filter-pengumuman-tahun');

  var filtered = dataPengumumanRaw.filter(function(item) {
    var matchQ = !q || (item.Judul && item.Judul.toLowerCase().includes(q)) || (item.Isi && item.Isi.toLowerCase().includes(q));
    var matchKat = (kat === 'Semua') || item.Kategori === kat;

    var d = parsePengumumanDate(item.Tgl_Buat);
    var itemBln = d ? (d.getMonth() + 1) : null;
    var itemThn = d ? d.getFullYear() : null;

    var matchBln = !bln || (itemBln === parseInt(bln, 10));
    var matchThn = !thn || (itemThn === parseInt(thn, 10));

    return matchQ && matchKat && matchBln && matchThn;
  });

  renderPengumumanList(filtered);
}

function openModalTambahPengumuman() {
  safeText('modal-pengumuman-title', 'Buat Pengumuman Baru');
  safeVal('form-pengumuman-id', '');
  safeVal('form-pengumuman-judul', '');
  safeVal('form-pengumuman-kategori', 'Umum');

  // Default tanggal kedaluwarsa: tanggal buat + 3 hari
  var dExp = new Date();
  dExp.setDate(dExp.getDate() + 3);
  var yyyy = dExp.getFullYear();
  var mm = String(dExp.getMonth() + 1).padStart(2, '0');
  var dd = String(dExp.getDate()).padStart(2, '0');
  safeVal('form-pengumuman-expire', yyyy + '-' + mm + '-' + dd);

  safeVal('form-pengumuman-isi', '');
  safeVal('form-pengumuman-penulis', currentUser ? currentUser.nama : 'Pengurus RT');
  safeVal('form-pengumuman-status', 'Ditayangkan');
  openModal('modal-pengumuman');
}

function editPengumuman(id) {
  var item = dataPengumumanRaw.find(function(p) { return p.ID_Pengumuman === id; });
  if (!item) return;

  safeText('modal-pengumuman-title', 'Edit Pengumuman');
  safeVal('form-pengumuman-id', item.ID_Pengumuman);
  safeVal('form-pengumuman-judul', item.Judul || '');
  safeVal('form-pengumuman-kategori', item.Kategori || 'Umum');
  safeVal('form-pengumuman-expire', item.Tgl_Expire || '');
  safeVal('form-pengumuman-isi', item.Isi || '');
  safeVal('form-pengumuman-penulis', item.Penulis || '');

  var st = item.Status || 'Ditayangkan';
  if (st === 'Aktif') st = 'Ditayangkan';
  if (st === 'Nonaktif' || st === 'Arsip') st = 'Tidak Ditayangkan';
  safeVal('form-pengumuman-status', st);

  openModal('modal-pengumuman');
}

function simpanPengumuman() {
  var id = safeVal('form-pengumuman-id');
  var judul = safeVal('form-pengumuman-judul').trim();
  var isi = safeVal('form-pengumuman-isi').trim();
  var kat = safeVal('form-pengumuman-kategori');
  var expire = safeVal('form-pengumuman-expire');
  var penulis = safeVal('form-pengumuman-penulis');
  var status = safeVal('form-pengumuman-status');

  if (!judul) { showToast('Judul pengumuman wajib diisi', 'error'); return; }
  if (!isi) { showToast('Isi pengumuman wajib diisi', 'error'); return; }

  var payload = {
    Judul: judul,
    Isi: isi,
    Kategori: kat,
    Tgl_Expire: expire ? formatTgl(expire) : '',
    Penulis: penulis,
    Status: status
  };

  var btn = document.getElementById('btn-save-pengumuman');
  var origHtml = btn ? btn.innerHTML : '<i class="fa fa-paper-plane"></i> Terbitkan';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Proses menyimpan...';
  }

  if (id) {
    if (typeof handleActionWithApproval === 'function') {
      handleActionWithApproval({
        modul: 'pengumuman',
        tipeAksi: 'Edit',
        idData: id,
        judulData: 'Pengumuman: ' + judul,
        dataBaru: payload,
        onDirectExecute: function() {
          google.script.run
            .withSuccessHandler(onSaved)
            .withFailureHandler(onError)
            .updatePengumuman(id, payload);
        },
        onSubmitted: function() {
          if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
          closeModal('modal-pengumuman');
        }
      });
      return;
    }
  }

  var runner = id
    ? google.script.run.withSuccessHandler(onSaved).withFailureHandler(onError).updatePengumuman(id, payload)
    : google.script.run.withSuccessHandler(onSaved).withFailureHandler(onError).addPengumuman(payload);

  function onSaved(res) {
    if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
    try {
      var r = JSON.parse(res);
      showToast(r.message, r.success ? 'success' : 'error');
      if (r.success) {
        closeModal('modal-pengumuman');
        loadPengumumanData();
      }
    } catch(e){}
  }

  function onError(err) {
    if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
    showToast('Gagal menerbitkan pengumuman: ' + (err.message || err), 'error');
  }
}

function hapusPengumuman(id) {
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'pengumuman',
      tipeAksi: 'Hapus',
      idData: id,
      judulData: 'Pengumuman ID: ' + id,
      onDirectExecute: function() {
        confirmDelete('Hapus pengumuman ini?', function() {
          google.script.run
            .withSuccessHandler(function(res) {
              try {
                var r = JSON.parse(res);
                showToast(r.message, r.success ? 'success' : 'error');
                if (r.success) loadPengumumanData();
              } catch(e){}
            })
            .deletePengumuman(id);
        });
      }
    });
    return;
  }

  confirmDelete('Hapus pengumuman ini?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) loadPengumumanData();
        } catch(e){}
      })
      .deletePengumuman(id);
  });
}

function exportPengumumanPDF() {
  var btn = document.getElementById('btn-export-pengumuman-pdf');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...'; }

  var filter = {
    status   : safeVal('filter-pengumuman-status') || 'Semua',
    kategori : safeVal('filter-pengumuman-kategori') || 'Semua',
    bulan    : safeVal('filter-pengumuman-bulan'),
    tahun    : safeVal('filter-pengumuman-tahun')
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
          a.download = r.data.filename || 'Rekap_Pengumuman_RT.pdf';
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

        showToast('Rekapitulasi pengumuman PDF berhasil dibuat', 'success');
      } catch(e) {
        showToast('Gagal memproses file PDF', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast('Gagal membuat PDF: ' + (err.message || err), 'error');
    })
    .exportPengumumanPDF(filter);
}