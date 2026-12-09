var dataUsulanRaw = [];
var _daftarKategoriUsulanList = ['Infrastruktur', 'Kebersihan Lingkungan', 'Keamanan & Ketertiban', 'Sosial & Keagamaan', 'Pelayanan Administrasi RT', 'Fasilitas Umum & Olahraga', 'Lainnya'];

function loadDaftarKategoriUsulan() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    updateKategoriUsulanDropdowns();
    return;
  }
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && Array.isArray(r.data) && r.data.length > 0) {
          _daftarKategoriUsulanList = r.data;
          updateKategoriUsulanDropdowns();
        }
      } catch(e) {}
    })
    .getDaftarKategoriUsulan();
}

function updateKategoriUsulanDropdowns() {
  var filterSel = document.getElementById('filter-usulan-kategori');
  if (filterSel) {
    var cur = filterSel.value;
    filterSel.innerHTML = '<option value="Semua">Semua Kategori</option>' +
      _daftarKategoriUsulanList.map(function(k) {
        return '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(k) + '</option>';
      }).join('');
  }

  var formSel = document.getElementById('form-usulan-kategori');
  if (formSel) {
    var curF = formSel.value || _daftarKategoriUsulanList[0];
    formSel.innerHTML = _daftarKategoriUsulanList.map(function(k) {
      return '<option value="' + esc(k) + '"' + (k === curF ? ' selected' : '') + '>' + esc(k) + '</option>';
    }).join('');
  }
}

function openModalKelolaKategoriUsulan() {
  var isLeader = window.isKetuaOrSuperAdmin ? window.isKetuaOrSuperAdmin() : false;
  if (!isLeader) {
    return showToast('Akses ditolak: Hanya Ketua RT dan Super Admin yang berhak mengelola kategori usulan', 'error');
  }

  safeVal('inp-tambah-kategori-usulan', '');
  if (_daftarKategoriUsulanList.length === 0) {
    loadDaftarKategoriUsulan();
  }
  renderDaftarKategoriUsulanListUI();
  openModal('modal-kelola-kategori-usulan');
  setTimeout(function() {
    var inp = document.getElementById('inp-tambah-kategori-usulan');
    if (inp) inp.focus();
  }, 100);
}

function renderDaftarKategoriUsulanListUI() {
  var container = document.getElementById('list-kelola-kategori-usulan-container');
  if (!container) return;
  if (!_daftarKategoriUsulanList || _daftarKategoriUsulanList.length === 0) {
    container.innerHTML = '<div class="p-4 text-center text-gray-400 text-xs">Belum ada daftar kategori</div>';
    return;
  }
  var html = '';
  _daftarKategoriUsulanList.forEach(function(item, idx) {
    html += '<div class="p-3 flex items-center justify-between hover:bg-gray-50 transition gap-2">' +
      '<div class="flex items-center gap-2.5">' +
      '  <span class="w-6 h-6 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold text-xs">' + (idx + 1) + '</span>' +
      '  <span class="font-semibold text-gray-800 text-xs">' + esc(item) + '</span>' +
      '</div>' +
      '<div class="flex items-center gap-1.5">' +
      '  <button type="button" onclick="editKategoriUsulanItem(' + idx + ')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Edit Kategori"><i class="fa fa-edit"></i> Edit</button>' +
      '  <button type="button" onclick="hapusKategoriUsulanItem(' + idx + ')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800 px-2.5 py-1 text-xs cursor-pointer flex items-center gap-1" title="Hapus Kategori"><i class="fa fa-trash"></i> Hapus</button>' +
      '</div>' +
      '</div>';
  });
  container.innerHTML = html;
}

function tambahKategoriUsulanBaru() {
  var inp = document.getElementById('inp-tambah-kategori-usulan');
  var val = inp ? inp.value.trim() : '';
  if (!val) return showToast('Ketik nama kategori terlebih dahulu', 'warning');
  if (_daftarKategoriUsulanList.some(function(item) { return item.toLowerCase() === val.toLowerCase(); })) {
    return showToast('Kategori "' + val + '" sudah ada di daftar', 'warning');
  }
  _daftarKategoriUsulanList.push(val);
  inp.value = '';
  renderDaftarKategoriUsulanListUI();
  updateKategoriUsulanDropdowns();
  saveDaftarKategoriUsulanKeServer();
}

function editKategoriUsulanItem(idx) {
  var currentVal = _daftarKategoriUsulanList[idx];
  var baru = prompt('Ubah nama kategori usulan/aspirasi:', currentVal);
  if (baru === null) return;
  baru = baru.trim();
  if (!baru) return showToast('Nama kategori tidak boleh kosong', 'warning');
  if (baru !== currentVal) {
    _daftarKategoriUsulanList[idx] = baru;
    renderDaftarKategoriUsulanListUI();
    updateKategoriUsulanDropdowns();
    saveDaftarKategoriUsulanKeServer();
  }
}

function hapusKategoriUsulanItem(idx) {
  var nama = _daftarKategoriUsulanList[idx];
  if (!confirm('Hapus kategori "' + nama + '" dari pilihan aspirasi?')) return;
  _daftarKategoriUsulanList.splice(idx, 1);
  renderDaftarKategoriUsulanListUI();
  updateKategoriUsulanDropdowns();
  saveDaftarKategoriUsulanKeServer();
}

function resetKategoriUsulanKeDefault() {
  if (!confirm('Kembalikan daftar kategori aspirasi ke preset standar?')) return;
  _daftarKategoriUsulanList = ['Infrastruktur', 'Kebersihan Lingkungan', 'Keamanan & Ketertiban', 'Sosial & Keagamaan', 'Pelayanan Administrasi RT', 'Fasilitas Umum & Olahraga', 'Lainnya'];
  renderDaftarKategoriUsulanListUI();
  updateKategoriUsulanDropdowns();
  saveDaftarKategoriUsulanKeServer();
}

function saveDaftarKategoriUsulanKeServer() {
  if (typeof google === 'undefined' || !google.script || !google.script.run) return;
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) showToast(r.message || 'Kategori usulan berhasil diperbarui', 'success');
      } catch(e) {}
    })
    .withFailureHandler(function(err) {
      showToast('Gagal menyimpan: ' + err.message, 'error');
    })
    .simpanDaftarKategoriUsulan(_daftarKategoriUsulanList);
}

function initUsulanPage() {
  try {
    // Tombol Kelola Kategori Usulan HANYA untuk Ketua RT dan Super Admin (disembunyikan untuk warga & pengurus lain)
    var isLeader = window.isKetuaOrSuperAdmin ? window.isKetuaOrSuperAdmin() : false;
    if (!isLeader) {
      safeHide('btn-kelola-kategori-usulan');
      safeHide('btn-kelola-kategori-usulan-modal');
    } else {
      safeShow('btn-kelola-kategori-usulan');
      safeShow('btn-kelola-kategori-usulan-modal');
    }

    // Set default filter bulan dan tahun berjalan
    var curD = new Date();
    var selBln = document.getElementById('filter-usulan-bulan');
    if (selBln && !selBln.value) {
      selBln.value = String(curD.getMonth() + 1);
    }
  } catch(e) {}
  loadDaftarKategoriUsulan();
  loadUsulanData();
  safeVal('form-usulan-nama', currentUser ? currentUser.nama : '');
}

function loadUsulanData() {
  var container = document.getElementById('list-usulan-container');
  if (container) container.innerHTML = '<div class="text-center py-12"><div class="spinner"></div></div>';

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          dataUsulanRaw = r.data || [];
          var totU = dataUsulanRaw.length;
          var baruU = dataUsulanRaw.filter(function(u){ return (u.Status || 'Baru') === 'Baru'; }).length;
          var prosesU = dataUsulanRaw.filter(function(u){ return (u.Status || '') === 'Diproses'; }).length;
          var selesaiU = dataUsulanRaw.filter(function(u){ return (u.Status || '') === 'Selesai'; }).length;
          if (document.getElementById('stat-usulan-total')) safeText('stat-usulan-total', totU + ' Usulan');
          if (document.getElementById('stat-usulan-baru')) safeText('stat-usulan-baru', baruU + ' Baru');
          if (document.getElementById('stat-usulan-proses')) safeText('stat-usulan-proses', prosesU + ' Diproses');
          if (document.getElementById('stat-usulan-selesai')) safeText('stat-usulan-selesai', selesaiU + ' Selesai');
          var selBln = document.getElementById('filter-usulan-bulan');
          if (selBln && !selBln.value) {
            selBln.value = String(new Date().getMonth() + 1);
          }
          setupFilterTahunUsulan();
          filterUsulan();
        }
      } catch(e) {}
    })
    .getAllUsulan();
}

function parseUsulanDate(val) {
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

function setupFilterTahunUsulan() {
  var sel = document.getElementById('filter-usulan-tahun');
  if (!sel) return;
  var currentYear = new Date().getFullYear();
  var currentThnVal = sel.value || String(currentYear);
  var years = [currentYear];

  dataUsulanRaw.forEach(function(item) {
    if (item.Tgl_Usul) {
      var d = parseUsulanDate(item.Tgl_Usul);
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

function renderUsulanList(list) {
  var container = document.getElementById('list-usulan-container');
  if (!container) return;

  if (!list || list.length === 0) {
    container.innerHTML = '<div class="card text-center py-12 text-gray-400">' +
                          '<i class="fa fa-comment-dots text-4xl mb-3 text-gray-300"></i>' +
                          '<p class="text-sm">Belum ada aspirasi atau usulan warga.</p>' +
                          '</div>';
    return;
  }

  var canEdit = hasAccess('usulan', 'edit');
  var canDelete = hasAccess('usulan', 'delete');

  container.innerHTML = list.map(function(item) {
    var st = item.Status || 'Baru';
    var badgeClass = 'badge-yellow';
    if (st === 'Diproses') badgeClass = 'badge-blue';
    else if (st === 'Selesai') badgeClass = 'badge-green';
    else if (st === 'Ditolak') badgeClass = 'badge-red';

    var responsBox = '';
    if (item.Respons && item.Respons.trim() !== '') {
      responsBox = '<div class="mt-3 p-3 bg-teal-50/70 border border-teal-100 rounded-xl text-xs">' +
                   '<p class="font-bold text-teal-900 flex items-center gap-1.5"><i class="fa fa-reply text-teal-700"></i> Tanggapan Pengurus RT:</p>' +
                   '<p class="text-teal-800 mt-1 whitespace-pre-line leading-relaxed">' + item.Respons + '</p>' +
                   '</div>';
    } else {
      responsBox = '<p class="text-xs text-gray-400 italic mt-2"><i class="fa fa-clock mr-1"></i>Menunggu tanggapan dari pengurus RT.</p>';
    }

    var aksiBtns = '';
    if (canEdit) {
      aksiBtns += '<button onclick="bukaModalRespons(\'' + item.ID_Usulan + '\')" class="btn btn-sm btn-secondary text-teal-700 hover:text-teal-900 text-xs"><i class="fa fa-reply mr-1"></i> Tanggapi</button> ';
    }
    if (canDelete) {
      aksiBtns += '<button onclick="hapusUsulan(\'' + item.ID_Usulan + '\')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800"><i class="fa fa-trash"></i></button>';
    }

    return '<div class="card p-5 border border-gray-100 hover:shadow-sm transition">' +
           '<div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-2">' +
           '<div class="flex items-center gap-2 flex-wrap">' +
           '<span class="badge ' + badgeClass + '">' + st + '</span>' +
           '<span class="badge badge-primary">' + (item.Kategori || 'Umum') + '</span>' +
           '<span class="text-xs text-gray-400"><i class="fa fa-calendar-alt mr-1"></i>' + formatTgl(item.Tgl_Usul) + '</span>' +
           '</div>' +
           (aksiBtns ? '<div class="flex gap-1">' + aksiBtns + '</div>' : '') +
           '</div>' +
           '<h3 class="font-bold text-gray-800 text-base mb-1">' + item.Judul + '</h3>' +
           '<p class="text-xs text-gray-500 mb-2">Pengusul: <span class="font-medium text-gray-700">' + (item.Nama_Pengusul || 'Warga') + '</span></p>' +
           '<p class="text-xs sm:text-sm text-gray-700 leading-relaxed whitespace-pre-line bg-gray-50 p-3 rounded-xl border border-gray-100">' + item.Isi + '</p>' +
           responsBox +
           '</div>';
  }).join('');
}

function filterUsulan() {
  var q = (safeVal('filter-usulan-search') || '').toLowerCase().trim();
  var kat = safeVal('filter-usulan-kategori');
  var st = safeVal('filter-usulan-status');
  var bln = safeVal('filter-usulan-bulan');
  var thn = safeVal('filter-usulan-tahun');

  var filtered = dataUsulanRaw.filter(function(item) {
    var matchQ = !q || (item.Judul && item.Judul.toLowerCase().includes(q)) || (item.Isi && item.Isi.toLowerCase().includes(q));
    var matchKat = (kat === 'Semua') || item.Kategori === kat;
    var matchSt = (st === 'Semua') || item.Status === st;

    var d = parseUsulanDate(item.Tgl_Usul);
    var itemBln = d ? (d.getMonth() + 1) : null;
    var itemThn = d ? d.getFullYear() : null;

    var matchBln = !bln || (itemBln === parseInt(bln, 10));
    var matchThn = !thn || (itemThn === parseInt(thn, 10));

    return matchQ && matchKat && matchSt && matchBln && matchThn;
  });

  renderUsulanList(filtered);
}

function openModalTambahUsulan() {
  safeVal('form-usulan-judul', '');
  safeVal('form-usulan-isi', '');
  safeVal('form-usulan-kategori', 'Infrastruktur');
  var currentName = (currentUser && currentUser.nama) ? currentUser.nama : (currentUser && currentUser.username ? currentUser.username : 'Pengguna');
  safeVal('form-usulan-nama', currentName);
  openModal('modal-usulan');
}

function kirimUsulan() {
  var currentName = (currentUser && currentUser.nama) ? currentUser.nama : (currentUser && currentUser.username ? currentUser.username : safeVal('form-usulan-nama').trim());
  var nama = currentName || 'Warga';
  var kat = safeVal('form-usulan-kategori');
  var judul = safeVal('form-usulan-judul').trim();
  var isi = safeVal('form-usulan-isi').trim();

  if (!nama) { showToast('Nama pengusul tidak valid', 'error'); return; }
  if (!judul) { showToast('Judul usulan wajib diisi', 'error'); return; }
  if (!isi) { showToast('Isi usulan wajib diisi', 'error'); return; }

  var payload = {
    Nama_Pengusul: nama,
    Kategori: kat,
    Judul: judul,
    Isi: isi,
    ID_KK: currentUser ? (currentUser.id_kk || currentUser.nomorKK || '') : ''
  };

  var btn = document.getElementById('btn-kirim-usulan');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Mengirim...'; }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-paper-plane"></i> Kirim Usulan'; }
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-usulan');
          loadUsulanData();
        }
      } catch(e){}
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-paper-plane"></i> Kirim Usulan'; }
      showToast(err.message, 'error');
    })
    .addUsulan(payload);
}

function bukaModalRespons(id) {
  var item = dataUsulanRaw.find(function(u) { return u.ID_Usulan === id; });
  if (!item) return;

  safeVal('form-respons-id', item.ID_Usulan);
  safeText('lbl-respons-judul', item.Judul);
  safeText('lbl-respons-isi', item.Isi);
  safeVal('form-respons-status', item.Status || 'Diproses');
  safeVal('form-respons-teks', item.Respons || '');
  openModal('modal-respons-usulan');
}

function simpanResponsUsulan() {
  var id = safeVal('form-respons-id');
  var status = safeVal('form-respons-status');
  var teks = safeVal('form-respons-teks').trim();

  if (!teks) { showToast('Tanggapan tidak boleh kosong', 'error'); return; }

  var btn = document.getElementById('btn-save-respons');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Menyimpan...'; }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-check"></i> Simpan Tanggapan'; }
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-respons-usulan');
          loadUsulanData();
        }
      } catch(e){}
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-check"></i> Simpan Tanggapan'; }
      showToast(err.message, 'error');
    })
    .respondUsulan(id, teks, status);
}

function hapusUsulan(id) {
  if (typeof handleActionWithApproval === 'function') {
    handleActionWithApproval({
      modul: 'usulan',
      tipeAksi: 'Hapus',
      idData: id,
      judulData: 'Usulan Warga ID: ' + id,
      onDirectExecute: function() {
        confirmDelete('Hapus usulan warga ini?', function() {
          google.script.run
            .withSuccessHandler(function(res) {
              try {
                var r = JSON.parse(res);
                showToast(r.message, r.success ? 'success' : 'error');
                if (r.success) loadUsulanData();
              } catch(e){}
            })
            .deleteUsulan(id);
        });
      }
    });
    return;
  }

  confirmDelete('Hapus usulan warga ini?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) loadUsulanData();
        } catch(e){}
      })
      .deleteUsulan(id);
  });
}

function exportUsulanPDF() {
  var btn = document.getElementById('btn-export-usulan-pdf');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...'; }

  var filter = {
    status   : safeVal('filter-usulan-status'),
    kategori : safeVal('filter-usulan-kategori'),
    bulan    : safeVal('filter-usulan-bulan'),
    tahun    : safeVal('filter-usulan-tahun')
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
          a.download = r.data.filename || 'Rekap_Usulan_Warga_RT.pdf';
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

        showToast('Rekapitulasi usulan warga PDF berhasil dibuat', 'success');
      } catch(e) {
        showToast('Gagal memproses file PDF', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast('Gagal membuat PDF: ' + (err.message || err), 'error');
    })
    .exportUsulanPDF(filter);
}