var dataUsersRaw = [];
var dataPersetujuanRaw = [];
var activePersetujuanItem = null;

function initUsersPage() {
  loadUsersData();
  loadPendingUsers();
  loadPersetujuanData();
  var btnMatrix = document.getElementById('tab-btn-users-matrix');
  if (btnMatrix) {
    var r = currentUser ? String(currentUser.role || '').toLowerCase().trim() : '';
    var canManageMatrix = (r === 'super admin' || r === 'superadmin' || r === 'ketua rt' || r === 'ketuart' || r === 'admin');
    btnMatrix.classList.toggle('hidden', !canManageMatrix);
  }
}

function loadUsersData() {
  showTableLoading('tbody-users', 9);
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          dataUsersRaw = r.data || [];
          var totU = dataUsersRaw.length;
          var petugasU = dataUsersRaw.filter(function(u){
            var rl = (u.Role || '').toLowerCase();
            return rl !== 'warga';
          }).length;
          var wargaU = dataUsersRaw.filter(function(u){ return (u.Role || '').toLowerCase() === 'warga'; }).length;
          if (document.getElementById('stat-user-total')) safeText('stat-user-total', totU + ' Akun');
          if (document.getElementById('stat-user-petugas')) safeText('stat-user-petugas', petugasU + ' Akun');
          if (document.getElementById('stat-user-warga')) safeText('stat-user-warga', wargaU + ' Akun');
          renderUsersTable(dataUsersRaw);
        } else {
          showTableEmpty('tbody-users', 7, r.message || 'Gagal memuat pengguna');
        }
      } catch(e) {
        showTableEmpty('tbody-users', 7, 'Terjadi kesalahan respon server');
      }
    })
    .withFailureHandler(function(err) {
      showTableEmpty('tbody-users', 7, err.message);
    })
    .getAllUsers();
  loadPendingUsers();
  loadPersetujuanData();
}

function getRoleBadgeClass(role) {
  var r = String(role || '').toLowerCase();
  if (r === 'super admin') return 'badge-purple';
  if (r === 'ketua rt') return 'badge-indigo';
  if (r === 'sekretaris') return 'badge-blue';
  if (r === 'bendahara') return 'badge-emerald';
  if (r.indexOf('inventaris') !== -1) return 'badge-teal';
  if (r.indexOf('sosial') !== -1) return 'badge-amber';
  if (r.indexOf('17an') !== -1) return 'badge-red';
  if (r.indexOf('tabungan') !== -1) return 'badge-cyan';
  if (r.indexOf('arisan') !== -1) return 'badge-pink';
  if (r === 'admin') return 'badge-blue';
  if (r === 'petugas') return 'badge-green';
  return 'badge-gray';
}

function renderUsersTable(list) {
  var tbody = document.getElementById('tbody-users');
  if (!tbody) return;

  if (!list || list.length === 0) {
    showTableEmpty('tbody-users', 9, 'Belum ada data user');
    return;
  }

  var isSuperAdmin = currentUser && (currentUser.role === 'Super Admin' || currentUser.role === 'Ketua RT');

  tbody.innerHTML = list.map(function(item) {
    var roleBadge = getRoleBadgeClass(item.Role);
    var isLocked = item.Status === 'Terkunci' || item.Status === 'Ditutup';
    var isDefaultPwd = item.Must_Change_Password === 'YA';

    var statusBadge = 'badge-green';
    var statusText = item.Status || 'Aktif';
    var rolePwdName = (item.Role === 'Super Admin' || item.Role === 'Ketua RT') ? 'Adminrt10*' : 'Wargart10!';
    if (isLocked) {
      statusBadge = 'badge-red';
      statusText = 'Terkunci (>10 Hari)';
    } else if (item.Status === 'Pending') {
      statusBadge = 'badge-yellow';
      statusText = 'Pending Approval';
    } else if (isDefaultPwd) {
      statusBadge = 'badge-amber';
      statusText = 'Sandi Default (' + rolePwdName + ')';
    }

    var aksiBtns = '';
    if (isSuperAdmin) {
      // Tombol Buka Kunci (Bila terkunci atau masih default)
      if (isLocked) {
        aksiBtns += '<button onclick="bukaKunciAkunAction(\'' + item.ID_User + '\', \'' + (item.Nama ? item.Nama.replace(/'/g, "\\'") : '') + '\')" class="btn btn-sm btn-secondary text-emerald-600 hover:text-emerald-800" title="Buka Kunci Akun (Berikan Waktu 10 Hari Baru)"><i class="fa fa-unlock"></i> Buka Kunci</button> ';
      }
      aksiBtns += '<button onclick="editUser(\'' + item.ID_User + '\')" class="btn btn-sm btn-secondary text-blue-600 hover:text-blue-800" title="Edit Akun & Role"><i class="fa fa-edit"></i></button> ';
      aksiBtns += '<button onclick="bukaModalResetPassword(\'' + item.ID_User + '\', \'' + (item.Nama ? item.Nama.replace(/'/g, "\\'") : '') + '\', \'' + (item.Username || item.NIK || item.Email || '') + '\', \'' + (item.Role || 'Warga') + '\')" class="btn btn-sm btn-secondary text-amber-600 hover:text-amber-800" title="Reset Kata Sandi ke ' + rolePwdName + '"><i class="fa fa-key"></i></button> ';
      if (item.Email !== currentUser.email && (!item.Username || item.Username !== currentUser.username)) {
        aksiBtns += '<button onclick="hapusUser(\'' + item.ID_User + '\', \'' + (item.Nama ? item.Nama.replace(/'/g, "\\'") : '') + '\')" class="btn btn-sm btn-secondary text-red-600 hover:text-red-800" title="Hapus Akun"><i class="fa fa-trash"></i></button>';
      }
    }

    var canViewUser = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(item.ID_KK || item.Nomor_KK, item.Nomor_KK, item.NIK) : true;
    var displayNoKK = (typeof maskIdentity === 'function') ? maskIdentity(item.Nomor_KK, canViewUser) : (item.Nomor_KK || '-');
    var displayNIK = (typeof maskIdentity === 'function') ? maskIdentity(item.NIK, canViewUser) : (item.NIK || '-');

    return '<tr>' +
           '<td>' +
             '<span class="font-bold text-gray-800 block text-xs">' + (item.Nama || '-') + '</span>' +
             (item.Nomor_KK ? '<span class="text-[10px] text-gray-400">KK: ' + displayNoKK + '</span>' : '') +
           '</td>' +
           '<td>' +
             (item.NIK ? ('<span class="font-mono text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">' + displayNIK + '</span>') : '<span class="text-xs text-gray-400 italic">-</span>') +
           '</td>' +
           '<td>' +
             (item.Username ? '<span class="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">' + item.Username + '</span>' : '<span class="text-xs text-gray-400 italic">-</span>') +
           '</td>' +
           '<td>' +
             (item.No_HP ? '<span class="text-xs font-mono text-emerald-800"><i class="fab fa-whatsapp text-emerald-600 mr-1"></i>' + item.No_HP + '</span>' : '<span class="text-xs text-gray-400 italic">-</span>') +
           '</td>' +
           '<td>' +
             (item.Email ? '<span class="font-mono text-xs text-gray-600">' + item.Email + '</span>' : '<span class="text-xs text-gray-400 italic">-</span>') +
           '</td>' +
           '<td><span class="badge ' + roleBadge + '">' + (item.Role || '-') + '</span></td>' +
           '<td><span class="badge ' + statusBadge + '">' + statusText + '</span></td>' +
           '<td class="text-xs text-gray-500 whitespace-nowrap">' + (item.Last_Login ? formatTgl(item.Last_Login) : '<span class="text-gray-400 italic">Belum login</span>') + '</td>' +
           '<td class="text-center whitespace-nowrap">' + (aksiBtns || '-') + '</td>' +
           '</tr>';
  }).join('');
}

function loadPendingUsers() {
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var pending = r.data || [];
          var countBadge = document.getElementById('badge-pending-count');
          if (countBadge) {
            countBadge.textContent = pending.length;
            countBadge.classList.toggle('hidden', pending.length === 0);
          }
          if (document.getElementById('stat-user-pending')) {
            safeText('stat-user-pending', pending.length + ' Akun');
          }

          var tbody = document.getElementById('tbody-pending-users');
          if (!tbody) return;

          if (pending.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-gray-400 text-xs"><i class="fa fa-check-circle text-emerald-500 mr-1"></i>Tidak ada antrean pendaftaran yang menunggu persetujuan.</td></tr>';
            return;
          }

          tbody.innerHTML = pending.map(function(item) {
            var canViewP = (typeof canViewFullIdentity === 'function') ? canViewFullIdentity(item.ID_KK || item.Nomor_KK, item.Nomor_KK, item.NIK) : true;
            var dPendNIK = (typeof maskIdentity === 'function') ? maskIdentity(item.NIK, canViewP) : item.NIK;
            var dPendKK = (typeof maskIdentity === 'function') ? maskIdentity(item.Nomor_KK, canViewP) : item.Nomor_KK;
            var nikDisplay = item.NIK ? ('<div class="text-xs text-indigo-700 font-mono mt-0.5"><i class="fa fa-id-card mr-1"></i>NIK: <b>' + dPendNIK + '</b></div>') : '<div class="text-[11px] text-gray-400 italic mt-0.5">Tidak mengisi NIK</div>';
            var noKKDisplay = item.Nomor_KK ? ('<div class="text-[11px] text-gray-500 font-mono">No. KK: ' + dPendKK + '</div>') : '';
            var catatanBadge = '';
            if (item.Catatan) {
              var isBelum = item.Catatan.indexOf('Belum terdaftar') !== -1;
              var badgeClass = isBelum ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-800 border-emerald-200';
              var iconClass = isBelum ? 'fa-exclamation-triangle text-rose-500' : 'fa-check-circle text-emerald-600';
              catatanBadge = '<div class="mt-1 text-[11px] font-medium px-2 py-0.5 rounded border inline-block ' + badgeClass + '"><i class="fa ' + iconClass + ' mr-1"></i>' + item.Catatan + '</div>';
            }

            var kontakInfo = '';
            if (item.No_HP) kontakInfo += '<div class="text-xs text-gray-700 font-mono"><i class="fa fa-phone text-gray-400 mr-1"></i>' + item.No_HP + '</div>';
            if (item.Email) kontakInfo += '<div class="text-xs text-teal-800 font-mono"><i class="fa fa-envelope text-gray-400 mr-1"></i>' + item.Email + '</div>';
            if (!kontakInfo) kontakInfo = '<span class="text-xs text-gray-400 italic">-</span>';

            if (item.isResetPassword) {
              catatanBadge = '<div class="mt-1"><span class="badge bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[10px]"><i class="fa fa-key mr-1"></i>Lupa Password (Permohonan Reset ke Default)</span></div>';
            }

            var aksiCol = '';
            if (item.isResetPassword) {
              aksiCol = '<div class="flex items-center justify-center gap-2">' +
                        '<button onclick="prosesApproveResetPassword(\'' + item.ID_User + '\', \'' + (item.ID_Persetujuan || '') + '\')" class="btn btn-sm bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer"><i class="fa fa-key"></i> Reset ke Default</button>' +
                        '<button onclick="prosesRejectResetPassword(\'' + (item.ID_Persetujuan || '') + '\')" class="btn btn-sm btn-danger text-xs flex items-center gap-1 cursor-pointer"><i class="fa fa-times"></i> Tolak</button>' +
                        '</div>';
            } else {
              aksiCol = '<div class="flex items-center justify-center gap-2">' +
                        '<select id="sel-role-' + item.ID_User + '" class="form-input text-xs py-1 w-40">' +
                        '<option value="Warga" selected>Warga</option>' +
                        '<option value="Sekretaris">Sekretaris</option>' +
                        '<option value="Bendahara">Bendahara</option>' +
                        '<option value="Seksi Inventaris">Seksi Inventaris</option>' +
                        '<option value="Seksi Sosial">Seksi Sosial</option>' +
                        '<option value="Seksi 17an">Seksi 17an</option>' +
                        '<option value="Seksi Tabungan">Seksi Tabungan</option>' +
                        '<option value="Seksi Arisan">Seksi Arisan</option>' +
                        '<option value="Seksi Keamanan">Seksi Keamanan</option>' +
                        '<option value="Ketua RT">Ketua RT</option>' +
                        '<option value="Super Admin">Super Admin</option>' +
                        '</select>' +
                        '<button onclick="prosesApprove(\'' + item.ID_User + '\')" class="btn btn-sm btn-primary text-xs"><i class="fa fa-check"></i> Setujui</button>' +
                        '<button onclick="prosesReject(\'' + item.ID_User + '\')" class="btn btn-sm btn-danger text-xs"><i class="fa fa-times"></i> Tolak</button>' +
                        '</div>';
            }

            return '<tr>' +
                   '<td>' +
                   '  <div class="font-bold text-gray-900 text-sm">' + (item.Nama || 'Pengguna Baru') + '</div>' +
                   nikDisplay +
                   noKKDisplay +
                   catatanBadge +
                   '</td>' +
                   '<td>' + kontakInfo + '</td>' +
                   '<td class="text-xs text-gray-500 whitespace-nowrap">' + formatTgl(item.Tgl_Daftar) + '</td>' +
                   '<td class="text-center">' + aksiCol + '</td>' +
                   '</tr>';
          }).join('');
        }
      } catch(e){}
    })
    .getPendingUsers();
}

function prosesApproveResetPassword(userId, idPersetujuan) {
  confirmAction('Setujui permohonan reset kata sandi akun ini ke kata sandi default RT?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            loadPendingUsers();
            loadUsersData();
            loadPersetujuanData();
          }
        } catch(e){}
      })
      .withFailureHandler(function(err) {
        showToast('Gagal memproses reset kata sandi: ' + err.message, 'error');
      })
      .prosesPersetujuan(idPersetujuan, 'Disetujui', 'Disetujui oleh admin: reset password ke default');
  }, 'Reset Kata Sandi ke Default', 'Ya, Reset Sandi', 'bg-amber-600');
}

function prosesRejectResetPassword(idPersetujuan) {
  confirmAction('Tolak permohonan reset kata sandi pengguna ini?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            loadPendingUsers();
            loadPersetujuanData();
          }
        } catch(e){}
      })
      .withFailureHandler(function(err) {
        showToast('Gagal menolak permohonan: ' + err.message, 'error');
      })
      .prosesPersetujuan(idPersetujuan, 'Ditolak', 'Permohonan reset password ditolak oleh admin');
  }, 'Tolak Permohonan', 'Tolak', 'bg-red-500');
}

function prosesApprove(userId) {
  var sel = document.getElementById('sel-role-' + userId);
  var role = sel ? sel.value : 'Warga';

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          loadPendingUsers();
          loadUsersData();
        }
      } catch(e){}
    })
    .approveUser(userId, role);
}

function prosesReject(userId) {
  confirmAction('Tolak permintaan akses pengguna ini?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) loadPendingUsers();
        } catch(e){}
      })
      .rejectUser(userId);
  }, 'Tolak Permintaan', 'Tolak Akses', 'bg-red-500');
}

// ─── PUSAT PERSETUJUAN PERUBAHAN DATA (EDIT & HAPUS) ──────────

function loadPersetujuanData() {
  var filterStatus = safeVal('filter-persetujuan-status') || 'Semua';
  var tbody = document.getElementById('tbody-persetujuan-list');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-gray-400 text-xs"><div class="spinner"></div> Memuat data persetujuan...</td></tr>';
  }

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          dataPersetujuanRaw = r.data || [];
          var pendingCount = dataPersetujuanRaw.filter(function(x) { return x.Status === 'Menunggu Persetujuan'; }).length;
          var badgeEl = document.getElementById('badge-approval-queue-count');
          if (badgeEl) {
            badgeEl.textContent = pendingCount;
            badgeEl.classList.toggle('hidden', pendingCount === 0);
          }
          renderPersetujuanTable(dataPersetujuanRaw);
        } else {
          showTableEmpty('tbody-persetujuan-list', 8, r.message || 'Gagal memuat persetujuan');
        }
      } catch(e) {
        showTableEmpty('tbody-persetujuan-list', 8, 'Respon server tidak valid');
      }
    })
    .withFailureHandler(function(err) {
      showTableEmpty('tbody-persetujuan-list', 8, err.message);
    })
    .getAllPersetujuan(filterStatus);
}

function renderPersetujuanTable(list) {
  var tbody = document.getElementById('tbody-persetujuan-list');
  if (!tbody) return;

  if (!list || list.length === 0) {
    showTableEmpty('tbody-persetujuan-list', 8, 'Tidak ada data antrean persetujuan.');
    return;
  }

  tbody.innerHTML = list.map(function(item) {
    var aksiBadge = (String(item.Tipe_Aksi).toLowerCase() === 'hapus') ? 'badge-red' : 'badge-amber';
    var statusBadge = 'badge-yellow';
    if (item.Status === 'Disetujui') statusBadge = 'badge-green';
    else if (item.Status === 'Ditolak') statusBadge = 'badge-red';

    var roleBadge = getRoleBadgeClass(item.Role_Pemohon);

    var btnReview = '<button onclick="bukaDetailPersetujuan(\'' + item.ID_Persetujuan + '\')" class="btn btn-sm btn-secondary text-primary hover:bg-primary/10 text-xs font-semibold">' +
                    '<i class="fa fa-search-plus mr-1"></i> Tinjau & Detail' +
                    '</button>';

    var reviewerInfo = item.Reviewer ? ('<span class="text-xs font-semibold text-gray-800">' + item.Reviewer + '</span><br><span class="text-[10px] text-gray-400">' + (item.Tgl_Review || '') + '</span>') : '<span class="text-xs text-gray-400">-</span>';

    return '<tr>' +
           '<td class="text-xs text-gray-600 whitespace-nowrap">' + (item.Tanggal || '-') + '</td>' +
           '<td>' +
             '<span class="font-bold text-gray-800 text-xs block">' + (item.Pemohon || '-') + '</span>' +
             '<span class="badge ' + roleBadge + ' text-[10px] mt-0.5 inline-block">' + (item.Role_Pemohon || '-') + '</span>' +
           '</td>' +
           '<td>' +
             '<span class="font-semibold text-gray-700 text-xs block capitalize">' + (item.Modul || '-') + '</span>' +
             '<span class="badge ' + aksiBadge + ' text-[10px] mt-0.5 inline-block font-bold">' + (item.Tipe_Aksi || '-') + '</span>' +
           '</td>' +
           '<td class="font-semibold text-gray-800 text-xs max-w-xs truncate" title="' + (item.Judul_Data || item.ID_Data) + '">' +
             (item.Judul_Data || item.ID_Data || '-') +
           '</td>' +
           '<td class="text-xs text-gray-600 max-w-xs truncate italic" title="' + (item.Alasan || '-') + '">' +
             (item.Alasan || '-') +
           '</td>' +
           '<td><span class="badge ' + statusBadge + '">' + (item.Status || '-') + '</span></td>' +
           '<td>' + reviewerInfo + '</td>' +
           '<td class="text-center whitespace-nowrap">' + btnReview + '</td>' +
           '</tr>';
  }).join('');
}

function bukaDetailPersetujuan(idPersetujuan) {
  var item = dataPersetujuanRaw.find(function(x) { return x.ID_Persetujuan === idPersetujuan; });
  if (!item) return;
  activePersetujuanItem = item;

  safeVal('detail-app-id', item.ID_Persetujuan);
  safeText('detail-app-pemohon', item.Pemohon || '-');
  safeText('detail-app-role', item.Role_Pemohon || '-');
  safeText('detail-app-waktu', item.Tanggal || '-');
  safeText('detail-app-modul', item.Modul ? item.Modul.toUpperCase() : '-');
  safeText('detail-app-aksi', item.Tipe_Aksi || '-');
  safeText('detail-app-dataterkait', (item.Judul_Data || item.ID_Data) + ' (ID: ' + item.ID_Data + ')');
  safeText('detail-app-alasan', item.Alasan || 'Tidak ada alasan khusus');

  var isApproverUser = currentUser && (currentUser.role === 'Super Admin' || currentUser.role === 'Ketua RT');
  var isOwner = currentUser && (
    (item.Pemohon || '').toLowerCase() === (currentUser.nama || '').toLowerCase() ||
    (item.Pemohon || '').toLowerCase() === (currentUser.email || '').toLowerCase()
  );

  // Bagian perbandingan data lama vs baru
  var diffSec = document.getElementById('detail-app-diff-section');
  if (diffSec) {
    if (String(item.Tipe_Aksi).toLowerCase() === 'edit' && (item.Data_Lama || item.Data_Baru)) {
      diffSec.classList.remove('hidden');
      try {
        var lamaObj = (typeof item.Data_Lama === 'string' && item.Data_Lama.startsWith('{')) ? JSON.parse(item.Data_Lama) : item.Data_Lama;
        var baruObj = (typeof item.Data_Baru === 'string' && item.Data_Baru.startsWith('{')) ? JSON.parse(item.Data_Baru) : item.Data_Baru;
        document.getElementById('detail-app-data-lama').textContent = typeof lamaObj === 'object' ? JSON.stringify(lamaObj, null, 2) : String(lamaObj || '-');
        document.getElementById('detail-app-data-baru').textContent = typeof baruObj === 'object' ? JSON.stringify(baruObj, null, 2) : String(baruObj || '-');
      } catch(e) {
        document.getElementById('detail-app-data-lama').textContent = String(item.Data_Lama || '-');
        document.getElementById('detail-app-data-baru').textContent = String(item.Data_Baru || '-');
      }
    } else {
      diffSec.classList.add('hidden');
    }
  }

  // Tinjauan hasil review
  var revSec = document.getElementById('detail-app-review-section');
  var inputSec = document.getElementById('detail-app-review-input-section');
  var btnApprove = document.getElementById('btn-app-approve');
  var btnReject = document.getElementById('btn-app-reject');
  var btnCancelOwn = document.getElementById('btn-app-cancel-own');

  safeVal('detail-app-catatan-input', '');

  if (item.Status === 'Menunggu Persetujuan') {
    if (revSec) revSec.classList.add('hidden');

    if (isApproverUser) {
      if (inputSec) inputSec.classList.remove('hidden');
      if (btnApprove) btnApprove.classList.remove('hidden');
      if (btnReject) btnReject.classList.remove('hidden');
      if (btnCancelOwn) btnCancelOwn.classList.add('hidden');
    } else {
      if (inputSec) inputSec.classList.add('hidden');
      if (btnApprove) btnApprove.classList.add('hidden');
      if (btnReject) btnReject.classList.add('hidden');
      if (btnCancelOwn) btnCancelOwn.classList.toggle('hidden', !isOwner);
    }
  } else {
    // Sudah diproses
    if (revSec) {
      revSec.classList.remove('hidden');
      safeText('detail-app-status-badge', item.Status);
      safeText('detail-app-tgl-review', item.Tgl_Review || '-');
      safeText('detail-app-reviewer', item.Reviewer || '-');
      safeText('detail-app-catatan-review', item.Catatan_Reviewer || 'Tidak ada catatan');
    }
    if (inputSec) inputSec.classList.add('hidden');
    if (btnApprove) btnApprove.classList.add('hidden');
    if (btnReject) btnReject.classList.add('hidden');
    if (btnCancelOwn) btnCancelOwn.classList.add('hidden');
  }

  openModal('modal-detail-persetujuan');
}

function prosesApprovalAction(statusApproval) {
  var id = safeVal('detail-app-id');
  var catatan = safeVal('detail-app-catatan-input').trim();

  if (!id) return;
  var konfirmasiTeks = (statusApproval === 'Disetujui')
    ? 'Setujui dan terapkan perubahan data ini sekarang?'
    : 'Tolak permohonan perubahan data ini?';

  confirmAction(konfirmasiTeks, function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            closeModal('modal-detail-persetujuan');
            loadPersetujuanData();
          }
        } catch(e){}
      })
      .withFailureHandler(function(err) {
        showToast('Gagal memproses: ' + err.message, 'error');
      })
      .prosesPersetujuan(id, statusApproval, catatan);
  }, 'Konfirmasi Tindakan', statusApproval === 'Disetujui' ? 'Setujui' : 'Tolak', statusApproval === 'Disetujui' ? 'bg-emerald-600' : 'bg-red-500');
}

function batalPermohonanAction() {
  var id = safeVal('detail-app-id');
  if (!id) return;

  confirmAction('Batalkan permohonan persetujuan ini?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            closeModal('modal-detail-persetujuan');
            loadPersetujuanData();
          }
        } catch(e){}
      })
      .batalPersetujuan(id);
  }, 'Batalkan Permohonan', 'Batalkan', 'bg-rose-600');
}

// ─── HELPER PASSWORD & TOGGLE ────────────────────────────────
function togglePasswordVisibility(inputId, btnEl) {
  var input = document.getElementById(inputId);
  if (!input) return;
  var isPwd = input.type === 'password';
  input.type = isPwd ? 'text' : 'password';
  if (btnEl) {
    var icon = btnEl.querySelector('i');
    if (icon) {
      icon.className = isPwd ? 'fa fa-eye-slash' : 'fa fa-eye';
    }
  }
}

function cekPanjangPassword(val) {
  var len = (val || '').length;
  var counterEl = document.getElementById('text-pwd-counter');
  var hintEl = document.getElementById('text-pwd-hint');
  if (counterEl) counterEl.textContent = len + ' / 10 karakter';
  if (hintEl) {
    if (len > 0 && len < 6) {
      hintEl.classList.remove('hidden');
    } else {
      hintEl.classList.add('hidden');
    }
  }
}

function cekPanjangPasswordReset(val) {
  var len = (val || '').length;
  var counterEl = document.getElementById('text-reset-pwd-counter');
  var hintEl = document.getElementById('text-reset-pwd-hint');
  if (counterEl) counterEl.textContent = len + ' / 10 karakter';
  if (hintEl) {
    if (len > 0 && len < 6) {
      hintEl.classList.remove('hidden');
    } else {
      hintEl.classList.add('hidden');
    }
  }
}

// ─── POP-UP CARI & PILIH WARGA ──────────────────────────────
var listWargaUserRaw = [];
var kategoriWargaUserFilter = 'semua';

function bukaModalPilihWargaUser() {
  openModal('modal-pilih-warga-user');
  var container = document.getElementById('list-warga-user-container');
  if (container) {
    container.innerHTML = '<div class="text-center py-10 text-gray-400 text-xs"><div class="spinner mb-2"></div> Memuat seluruh data warga & status pengurus...</div>';
  }
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          listWargaUserRaw = r.data || [];
          renderWargaUserList();
        } else {
          if (container) container.innerHTML = '<div class="text-center py-8 text-rose-500 text-xs">' + (r.message || 'Gagal mengambil data warga') + '</div>';
        }
      } catch(e) {
        if (container) container.innerHTML = '<div class="text-center py-8 text-rose-500 text-xs">Gagal mengurai respon server</div>';
      }
    })
    .withFailureHandler(function(err) {
      if (container) container.innerHTML = '<div class="text-center py-8 text-rose-500 text-xs">' + err.message + '</div>';
    })
    .getWargaListForUserCreation();
}

function setKategoriWargaUser(kat, el) {
  kategoriWargaUserFilter = kat;
  document.querySelectorAll('.btn-filter-warga').forEach(function(b) {
    b.classList.remove('active', 'bg-blue-600', 'text-white');
    b.classList.add('bg-white', 'text-gray-700');
  });
  if (el) {
    el.classList.add('active', 'bg-blue-600', 'text-white');
    el.classList.remove('bg-white', 'text-gray-700');
  }
  renderWargaUserList();
}

function filterWargaUserList() {
  renderWargaUserList();
}

function renderWargaUserList() {
  var container = document.getElementById('list-warga-user-container');
  if (!container) return;

  var q = (safeVal('cari-warga-user-input') || '').trim().toLowerCase();

  var filtered = listWargaUserRaw.filter(function(w) {
    // Filter Kategori
    if (kategoriWargaUserFilter === 'kk' && w.tipe !== 'Kepala Keluarga') return false;
    if (kategoriWargaUserFilter === 'anggota' && w.tipe === 'Kepala Keluarga') return false;
    if (kategoriWargaUserFilter === 'pengurus' && !w.isPengurus) return false;

    // Filter Query Teks
    if (q) {
      var matchNama = (w.nama || '').toLowerCase().indexOf(q) !== -1;
      var matchKK = (w.noKK || '').toLowerCase().indexOf(q) !== -1;
      var matchTelp = (w.noTelp || '').toLowerCase().indexOf(q) !== -1;
      var matchJab = (w.jabatan || '').toLowerCase().indexOf(q) !== -1;
      return matchNama || matchKK || matchTelp || matchJab;
    }
    return true;
  });

  safeText('count-warga-user-info', 'Menampilkan ' + filtered.length + ' dari ' + listWargaUserRaw.length + ' warga');

  if (filtered.length === 0) {
    container.innerHTML = '<div class="text-center py-10 text-gray-400 text-xs"><i class="fa fa-user-slash text-2xl mb-1 text-gray-300 block"></i> Tidak ada warga yang sesuai pencarian</div>';
    return;
  }

  container.innerHTML = filtered.map(function(w, idx) {
    var pengurusBadge = w.isPengurus
      ? '<span class="inline-flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-bold"><i class="fa fa-star text-amber-500"></i> Pengurus: ' + w.jabatan + '</span>'
      : '<span class="inline-flex items-center gap-1 bg-gray-100 text-gray-600 px-2 py-0.5 rounded text-[10px] font-medium"><i class="fa fa-user text-gray-400"></i> Warga Biasa</span>';

    var roleDefaultDesc = w.isPengurus
      ? '<span class="text-indigo-600 font-bold">' + w.suggestedRole + '</span>'
      : '<span class="text-emerald-700 font-bold">Warga</span>';

    return '<div class="p-3 bg-white border border-gray-200 rounded-xl hover:border-blue-300 hover:shadow-xs transition flex items-center justify-between gap-3">' +
           '<div class="min-w-0 flex-1">' +
             '<div class="flex items-center gap-2 flex-wrap">' +
               '<h5 class="font-bold text-gray-800 text-xs sm:text-sm">' + w.nama + '</h5>' +
               '<span class="badge badge-blue text-[10px]">' + w.tipe + '</span>' +
               pengurusBadge +
             '</div>' +
             '<div class="flex items-center gap-3 text-[11px] text-gray-500 mt-1 flex-wrap">' +
               (w.noKK ? '<span><i class="fa fa-id-card text-gray-400 mr-1"></i>No. KK: ' + w.noKK + '</span>' : '') +
               (w.noTelp ? '<span><i class="fab fa-whatsapp text-emerald-500 mr-1"></i>' + w.noTelp + '</span>' : '') +
               (w.email ? '<span><i class="fa fa-envelope text-blue-400 mr-1"></i>' + w.email + '</span>' : '') +
               '<span>Default Hak Akses: ' + roleDefaultDesc + '</span>' +
             '</div>' +
           '</div>' +
           '<button type="button" onclick="pilihWargaUntukUser(' + idx + ')" class="btn btn-sm btn-primary text-xs flex-shrink-0 cursor-pointer shadow-xs">' +
             '<i class="fa fa-check mr-1"></i> Pilih' +
           '</button>' +
         '</div>';
  }).join('');
}

function pilihWargaUntukUser(filteredOrIdx) {
  var w = (typeof filteredOrIdx === 'object') ? filteredOrIdx : null;
  if (!w && listWargaUserRaw) {
    var q = (safeVal('cari-warga-user-input') || '').trim().toLowerCase();
    var filtered = listWargaUserRaw.filter(function(item) {
      if (kategoriWargaUserFilter === 'kk' && item.tipe !== 'Kepala Keluarga') return false;
      if (kategoriWargaUserFilter === 'anggota' && item.tipe === 'Kepala Keluarga') return false;
      if (kategoriWargaUserFilter === 'pengurus' && !item.isPengurus) return false;
      if (q) {
        var matchNama = (item.nama || '').toLowerCase().indexOf(q) !== -1;
        var matchKK = (item.noKK || '').toLowerCase().indexOf(q) !== -1;
        var matchTelp = (item.noTelp || '').toLowerCase().indexOf(q) !== -1;
        var matchJab = (item.jabatan || '').toLowerCase().indexOf(q) !== -1;
        return matchNama || matchKK || matchTelp || matchJab;
      }
      return true;
    });
    w = filtered[filteredOrIdx];
  }
  if (!w) return;

  // Isi data ke form user
  safeVal('form-user-nama', w.nama || '');
  safeVal('form-user-nomorkk', w.noKK || '');
  safeVal('form-user-nik', w.nik || '');
  safeVal('form-user-username', w.suggestedUsername || '');
  safeVal('form-user-email', w.email || '');

  // Parse nomor telepon ke dropdown kode negara & input nomor
  if (w.noTelp) {
    if (typeof parseSavedPhone === 'function') {
      var p = parseSavedPhone(w.noTelp);
      safeVal('form-user-kode-negara', p.countryCode || '+62');
      safeVal('form-user-nohp', p.number || '');
    } else {
      var digits = String(w.noTelp).replace(/[^\d]/g, '');
      if (digits.startsWith('62')) digits = digits.substring(2);
      else if (digits.startsWith('0')) digits = digits.substring(1);
      safeVal('form-user-kode-negara', '+62');
      safeVal('form-user-nohp', digits);
    }
  } else {
    safeVal('form-user-nohp', '');
  }

  // Aturan Role Otomatis Sesuai Permintaan:
  // - Warga non-pengurus: role default 'Warga'
  // - Warga pengurus: role default otomatis sesuai jabatannya
  // - Tetap dapat diedit manual oleh Super Admin / Ketua RT
  var roleSelect = document.getElementById('form-user-role');
  var detectionBox = document.getElementById('box-user-detection');
  var detectionTitle = document.getElementById('box-user-detection-title');
  var detectionDesc = document.getElementById('box-user-detection-desc');
  var detectionIcon = document.getElementById('box-user-detection-icon');

  if (w.isPengurus) {
    // Cek apakah ada option yang sesuai
    var matchedRole = 'Warga';
    if (roleSelect) {
      for (var i = 0; i < roleSelect.options.length; i++) {
        var optVal = roleSelect.options[i].value;
        if (optVal.toLowerCase() === (w.jabatan || '').toLowerCase()) {
          matchedRole = optVal;
          break;
        }
      }
      // Fallback matching partial
      if (matchedRole === 'Warga') {
        var jLow = (w.jabatan || '').toLowerCase();
        if (jLow.indexOf('ketua') !== -1) matchedRole = 'Ketua RT';
        else if (jLow.indexOf('sekretaris') !== -1) matchedRole = 'Sekretaris';
        else if (jLow.indexOf('bendahara') !== -1) matchedRole = 'Bendahara';
        else if (jLow.indexOf('inventaris') !== -1) matchedRole = 'Seksi Inventaris';
        else if (jLow.indexOf('sosial') !== -1) matchedRole = 'Seksi Sosial';
        else if (jLow.indexOf('17an') !== -1) matchedRole = 'Seksi 17an';
        else if (jLow.indexOf('tabungan') !== -1) matchedRole = 'Seksi Tabungan';
        else if (jLow.indexOf('arisan') !== -1) matchedRole = 'Seksi Arisan';
        else if (jLow.indexOf('keamanan') !== -1 || jLow.indexOf('ronda') !== -1) matchedRole = 'Seksi Keamanan';
      }
      roleSelect.value = matchedRole;
    }

    if (detectionBox) {
      detectionBox.className = 'p-3 rounded-xl border text-xs bg-indigo-50 border-indigo-200 text-indigo-950 block';
      detectionIcon.className = 'fa fa-star text-amber-500 text-sm mt-0.5';
      detectionTitle.textContent = 'Terdeteksi sebagai Pengurus RT: ' + w.jabatan;
      detectionDesc.textContent = 'Role hak akses otomatis ditetapkan sebagai "' + matchedRole + '". Super Admin atau Ketua RT tetap dapat menyesuaikannya secara manual di dropdown bila diperlukan.';
    }
  } else {
    if (roleSelect) roleSelect.value = 'Warga';
    if (detectionBox) {
      detectionBox.className = 'p-3 rounded-xl border text-xs bg-emerald-50 border-emerald-200 text-emerald-950 block';
      detectionIcon.className = 'fa fa-user-check text-emerald-600 text-sm mt-0.5';
      detectionTitle.textContent = 'Terdeteksi sebagai Warga (Non-Pengurus)';
      detectionDesc.textContent = 'Role hak akses otomatis disetel ke "Warga" (akses mandiri papan info, permohonan surat & usulan). Anda dapat mengubahnya secara manual jika warga ditugaskan sebagai pengurus.';
    }
  }

  closeModal('modal-pilih-warga-user');
  showToast('Data warga ' + w.nama + ' berhasil dimuat ke formulir hak akses.', 'success');
}

// ─── CRUD USER ──────────────────────────────────────────────

function openModalTambahUser() {
  safeText('modal-user-title', 'Tambah Pengguna & Hak Akses Baru');
  safeVal('form-user-id', '');
  safeVal('form-user-nomorkk', '');
  safeVal('form-user-nik', '');
  safeVal('form-user-nama', '');
  safeVal('form-user-username', '');
  safeVal('form-user-nohp', '');
  safeVal('form-user-kode-negara', '+62');
  safeVal('form-user-email', '');
  safeVal('form-user-role', 'Warga');
  safeVal('form-user-status', 'Aktif');
  safeVal('form-user-password', '');
  cekPanjangPassword('');

  var boxDetection = document.getElementById('box-user-detection');
  if (boxDetection) boxDetection.classList.add('hidden');

  var lblPwdReq = document.getElementById('label-pwd-required');
  if (lblPwdReq) lblPwdReq.classList.remove('hidden');

  var descEditPwd = document.getElementById('desc-edit-pwd');
  if (descEditPwd) descEditPwd.classList.add('hidden');

  openModal('modal-user');
}

function editUser(id) {
  var item = dataUsersRaw.find(function(u) { return u.ID_User === id; });
  if (!item) return;

  safeText('modal-user-title', 'Edit Pengguna & Hak Akses: ' + item.Nama);
  safeVal('form-user-id', item.ID_User);
  safeVal('form-user-nomorkk', item.Nomor_KK || '');
  safeVal('form-user-nik', item.NIK || '');
  safeVal('form-user-nama', item.Nama || '');
  safeVal('form-user-username', item.Username || '');
  safeVal('form-user-email', item.Email || '');
  safeVal('form-user-role', item.Role || 'Warga');
  safeVal('form-user-status', item.Status || 'Aktif');
  safeVal('form-user-password', '');
  cekPanjangPassword('');

  // No HP parsing
  if (item.No_HP) {
    if (typeof parseSavedPhone === 'function') {
      var p = parseSavedPhone(item.No_HP);
      safeVal('form-user-kode-negara', p.countryCode || '+62');
      safeVal('form-user-nohp', p.number || '');
    } else {
      var digits = String(item.No_HP).replace(/[^\d]/g, '');
      if (digits.startsWith('62')) digits = digits.substring(2);
      else if (digits.startsWith('0')) digits = digits.substring(1);
      safeVal('form-user-kode-negara', '+62');
      safeVal('form-user-nohp', digits);
    }
  } else {
    safeVal('form-user-nohp', '');
  }

  var boxDetection = document.getElementById('box-user-detection');
  if (boxDetection) boxDetection.classList.add('hidden');

  var lblPwdReq = document.getElementById('label-pwd-required');
  if (lblPwdReq) lblPwdReq.classList.add('hidden');

  var descEditPwd = document.getElementById('desc-edit-pwd');
  if (descEditPwd) descEditPwd.classList.remove('hidden');

  openModal('modal-user');
}

function simpanUser() {
  var id = safeVal('form-user-id');
  var nama = safeVal('form-user-nama').trim();
  var nik = safeVal('form-user-nik').trim();
  var username = safeVal('form-user-username').trim().toLowerCase();
  var noHPRaw = safeVal('form-user-nohp').trim();
  var kodeNegara = safeVal('form-user-kode-negara') || '+62';
  var email = safeVal('form-user-email').trim();
  var role = safeVal('form-user-role');
  var status = safeVal('form-user-status');
  var nomorKK = safeVal('form-user-nomorkk');
  var password = safeVal('form-user-password').trim();

  if (!nama) { showToast('Nama lengkap pengguna wajib diisi', 'error'); return; }
  if (!role) { showToast('Tingkat akses (Role) wajib dipilih', 'error'); return; }

  // Gabungkan No HP dengan Kode Negara jika diisi
  var noHPFinal = '';
  if (noHPRaw) {
    if (typeof combinePhoneWithCountryCode === 'function') {
      noHPFinal = combinePhoneWithCountryCode(kodeNegara, noHPRaw);
    } else {
      var cleanDigits = noHPRaw.replace(/^0+/, '');
      noHPFinal = kodeNegara + cleanDigits;
    }
  }

  if (!email && !username && !noHPFinal && !nik) {
    showToast('Minimal salah satu dari NIK, Nama Akun (Username), Email, atau No. HP wajib diisi agar pengguna bisa login!', 'error');
    return;
  }

  // Validasi Kata Sandi (6 - 10 karakter bila diisi)
  if (password && (password.length < 6 || password.length > 10)) {
    showToast('Kata sandi harus terdiri dari 6 hingga 10 karakter', 'error');
    return;
  }

  var payload = {
    Nama: nama,
    NIK: nik,
    Username: username,
    No_HP: noHPFinal,
    Email: email,
    Role: role,
    Status: status,
    Nomor_KK: nomorKK,
    Password: password // Jika kosong, backend otomatis memasang default 'Wargart10!'
  };

  var runner = id
    ? google.script.run.withSuccessHandler(onSaved).updateUser(id, payload)
    : google.script.run.withSuccessHandler(onSaved).addUser(payload);

  function onSaved(res) {
    try {
      var r = JSON.parse(res);
      showToast(r.message, r.success ? 'success' : 'error');
      if (r.success) {
        closeModal('modal-user');
        loadUsersData();
      }
    } catch(e){}
  }
}

// ─── RESET KATA SANDI OLEH ADMIN ─────────────────────────────

function bukaModalResetPassword(userId, nama, identitas, role) {
  var defaultPwd = (role === 'Super Admin' || role === 'Ketua RT') ? 'Adminrt10*' : 'Wargart10!';
  var roleInfo = (role === 'Super Admin') ? ' (Bebas / Tidak Wajib Diubah)' : ' (Wajib Diganti Dalam 10 Hari)';
  safeVal('reset-pwd-user-id', userId);
  safeText('reset-pwd-nama-user', (nama || 'Pengguna') + ' — ' + (role || 'Warga'));
  safeText('reset-pwd-info-user', 'Identitas Login: ' + (identitas || '-') + ' | Default: ' + defaultPwd + roleInfo);
  safeVal('reset-pwd-input', defaultPwd);
  cekPanjangPasswordReset(defaultPwd);
  openModal('modal-reset-pwd-admin');
}

function simpanResetPasswordAction() {
  var userId = safeVal('reset-pwd-user-id');
  var newPwd = safeVal('reset-pwd-input').trim();

  if (!userId) return;
  if (!newPwd) {
    showToast('Kata sandi baru wajib diisi', 'error');
    return;
  }
  if (newPwd.length < 6 || newPwd.length > 10) {
    showToast('Kata sandi baru harus terdiri dari 6 hingga 10 karakter', 'error');
    return;
  }

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-reset-pwd-admin');
          loadUsersData();
        }
      } catch(e){}
    })
    .withFailureHandler(function(err) {
      showToast(err.message, 'error');
    })
    .resetUserPassword(userId, newPwd);
}

// ─── BUKA KUNCI AKUN (>10 HARI KADALUWARSA) ───────────────────

function bukaKunciAkunAction(userId, nama) {
  confirmAction('Buka kembali akun ' + nama + ' dan berikan waktu 10 hari lagi (sampai jam 23.59) untuk mengubah kata sandi default?', function() {
    showToast('Membuka kunci akun...', 'info');
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) loadUsersData();
        } catch(e){}
      })
      .withFailureHandler(function(err) {
        showToast('Gagal: ' + err.message, 'error');
      })
      .unlockUserAccount(userId);
  }, 'Buka Kunci Akun Warga', 'Buka Kunci & Beri 10 Hari', 'bg-emerald-600');
}

// ─── EKSPOR PDF AKUN BARU ─────────────────────────────────────

function eksporPDFAkunBaru() {
  showToast('Menyiapkan dokumen daftar akun baru & kartu login...', 'info');
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success && r.data && r.data.html) {
          var iframe = document.getElementById('iframe-pdf-user');
          if (iframe) {
            iframe.srcdoc = r.data.html;
          }
          safeText('pdf-user-subtitle', 'Total ' + (r.data.count || 0) + ' Akun Baru & Belum Pernah Login');
          openModal('modal-preview-pdf-user');
        } else {
          showToast(r.message || 'Tidak ada data akun baru untuk diekspor', 'info');
        }
      } catch(e) {
        showToast('Respon dokumen tidak valid', 'error');
      }
    })
    .withFailureHandler(function(err) {
      showToast('Gagal menyiapkan PDF: ' + err.message, 'error');
    })
    .exportAkunBaruPDF();
}

function cetakPDFUserIframe() {
  var iframe = document.getElementById('iframe-pdf-user');
  if (iframe && iframe.contentWindow) {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  } else {
    showToast('Iframe dokumen belum siap', 'error');
  }
}

function hapusUser(id, nama) {
  confirmDelete('Hapus akun ' + nama + ' dari sistem?', function() {
    google.script.run
      .withSuccessHandler(function(res) {
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) loadUsersData();
        } catch(e){}
      })
      .deleteUser(id);
  });
}

// ── Matriks Hak Akses Dinamis Per Kategori User ─────────────────────────────
var roleMatrixDraft = {};
var roleMatrixDefaults = {};
var roleMatrixMenus = [];
var activeMatrixRole = 'Super Admin';

function escMatrixHtml(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isProtectedSuperAdminRow(role, modulKey) {
  return role === 'Super Admin' && (modulKey === 'users' || modulKey === 'pengaturan');
}

function loadRoleAccessMatrix() {
  var tbody = document.getElementById('tbody-role-matrix');
  if (tbody) showTableLoading('tbody-role-matrix', 6);

  roleMatrixMenus = (typeof window.discoverAppMenus === 'function')
    ? window.discoverAppMenus()
    : [];
  var discoveredKeys = roleMatrixMenus.map(function(m) { return m.key; });

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (!r.success || !r.data) {
          if (tbody) showTableEmpty('tbody-role-matrix', 6, r.message || 'Gagal memuat matriks hak akses');
          return;
        }
        roleMatrixDraft = JSON.parse(JSON.stringify(r.data.effectiveMatrix || {}));
        roleMatrixDefaults = JSON.parse(JSON.stringify(r.data.defaultMatrix || {}));

        var sel = document.getElementById('matrix-role-select');
        if (sel && Array.isArray(r.data.roles)) {
          var prev = sel.value || activeMatrixRole;
          sel.innerHTML = r.data.roles.map(function(rl) {
            return '<option value="' + escMatrixHtml(rl) + '">' + escMatrixHtml(rl) + '</option>';
          }).join('');
          if (r.data.roles.indexOf(prev) !== -1) {
            sel.value = prev;
            activeMatrixRole = prev;
          } else {
            activeMatrixRole = r.data.roles[0] || 'Super Admin';
            sel.value = activeMatrixRole;
          }
        }
        renderRoleMatrixTable();
      } catch (e) {
        if (tbody) showTableEmpty('tbody-role-matrix', 6, 'Kesalahan format data matriks');
      }
    })
    .withFailureHandler(function(err) {
      if (tbody) showTableEmpty('tbody-role-matrix', 6, (err && err.message) || 'Gagal memuat matriks');
    })
    .getRoleAccessMatrix(discoveredKeys);
}

function onChangeMatrixRole(roleName) {
  activeMatrixRole = roleName || 'Super Admin';
  renderRoleMatrixTable();
}

function renderRoleMatrixTable() {
  var tbody = document.getElementById('tbody-role-matrix');
  if (!tbody) return;
  if (!roleMatrixMenus || roleMatrixMenus.length === 0) {
    showTableEmpty('tbody-role-matrix', 6, 'Tidak ada menu aplikasi yang terdeteksi');
    return;
  }

  var rolePerms = roleMatrixDraft[activeMatrixRole] || {};
  var defPermsMap = roleMatrixDefaults[activeMatrixRole] || {};
  var actions = ['view', 'add', 'edit', 'delete'];

  tbody.innerHTML = roleMatrixMenus.map(function(menu) {
    var key = menu.key;
    var perms = Array.isArray(rolePerms[key]) ? rolePerms[key] : [];
    var defPerms = Array.isArray(defPermsMap[key]) ? defPermsMap[key] : [];
    var isLocked = isProtectedSuperAdminRow(activeMatrixRole, key);

    var sortedA = perms.slice().sort().join(',');
    var sortedD = defPerms.slice().sort().join(',');
    var isCustomized = sortedA !== sortedD;

    var groupBadge = menu.group === 'Administrasi & Sistem'
      ? '<span class="badge badge-purple text-[10px]">Administrasi</span>'
      : (menu.type === 'submenu'
        ? '<span class="badge badge-amber text-[10px]">Sub-Menu</span>'
        : '<span class="badge badge-blue text-[10px]">Menu Utama</span>');

    var customBadge = isCustomized
      ? '<span class="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Diubah</span>'
      : '';
    var lockBadge = isLocked
      ? '<span class="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600" title="Terkunci untuk keamanan Super Admin"><i class="fa fa-lock mr-0.5"></i>Terkunci</span>'
      : '';

    var cells = actions.map(function(aksi) {
      var checked = perms.indexOf(aksi) !== -1 ? 'checked' : '';
      var disabled = isLocked ? 'disabled' : '';
      return '<td class="text-center">' +
        '<input type="checkbox" class="w-4 h-4 accent-indigo-600 cursor-pointer rounded" ' +
        checked + ' ' + disabled + ' ' +
        'onchange="onToggleMatrixCheck(\'' + escMatrixHtml(key) + '\', \'' + aksi + '\', this.checked)">' +
      '</td>';
    }).join('');

    return '<tr class="hover:bg-slate-50/80">' +
      '<td><div class="font-semibold text-gray-800 text-xs sm:text-sm">' + escMatrixHtml(menu.label) + customBadge + lockBadge + '</div>' +
      '<div class="text-[10px] text-gray-400 font-mono">' + escMatrixHtml(key) + '</div></td>' +
      '<td>' + groupBadge + '</td>' +
      cells +
    '</tr>';
  }).join('');
}

function onToggleMatrixCheck(modulKey, aksi, isChecked) {
  if (isProtectedSuperAdminRow(activeMatrixRole, modulKey)) return;
  roleMatrixDraft[activeMatrixRole] = roleMatrixDraft[activeMatrixRole] || {};
  var current = Array.isArray(roleMatrixDraft[activeMatrixRole][modulKey])
    ? roleMatrixDraft[activeMatrixRole][modulKey].slice()
    : [];

  if (isChecked) {
    if (current.indexOf(aksi) === -1) current.push(aksi);
    if (aksi !== 'view' && current.indexOf('view') === -1) current.push('view');
  } else {
    current = current.filter(function(a) { return a !== aksi; });
    if (aksi === 'view') current = [];
  }

  roleMatrixDraft[activeMatrixRole][modulKey] = current;
  renderRoleMatrixTable();
}

function toggleAllMatrixForCurrentRole(checkAll) {
  roleMatrixDraft[activeMatrixRole] = roleMatrixDraft[activeMatrixRole] || {};
  roleMatrixMenus.forEach(function(menu) {
    var key = menu.key;
    if (isProtectedSuperAdminRow(activeMatrixRole, key)) {
      roleMatrixDraft[activeMatrixRole][key] = ['view', 'add', 'edit', 'delete'];
      return;
    }
    roleMatrixDraft[activeMatrixRole][key] = checkAll ? ['view', 'add', 'edit', 'delete'] : [];
  });
  renderRoleMatrixTable();
}

function saveRoleAccessMatrixAction() {
  var btn = document.getElementById('btn-matrix-save');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Menyimpan...'; }
  var discoveredKeys = roleMatrixMenus.map(function(m) { return m.key; });

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save mr-1"></i> Simpan Perubahan'; }
      try {
        var r = JSON.parse(res);
        showToast(r.message || (r.success ? 'Disimpan' : 'Gagal menyimpan'), r.success ? 'success' : 'error');
        if (r.success && r.data) {
          if (r.data.effectiveMatrix) roleMatrixDraft = JSON.parse(JSON.stringify(r.data.effectiveMatrix));
          if (r.data.currentUserAkses && typeof userAkses !== 'undefined') {
            userAkses = r.data.currentUserAkses;
            if (typeof window.applyMenuAccessVisibility === 'function') window.applyMenuAccessVisibility();
          }
          renderRoleMatrixTable();
        }
      } catch (e) {
        showToast('Respon server tidak valid', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save mr-1"></i> Simpan Perubahan'; }
      showToast('Gagal menyimpan: ' + ((err && err.message) || err), 'error');
    })
    .saveRoleAccessMatrix(roleMatrixDraft, discoveredKeys);
}

function resetRoleAccessMatrixAction() {
  var doReset = function() {
    var btn = document.getElementById('btn-matrix-reset');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Mereset...'; }
    var discoveredKeys = roleMatrixMenus.map(function(m) { return m.key; });

    google.script.run
      .withSuccessHandler(function(res) {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-undo mr-1"></i> Reset Default'; }
        try {
          var r = JSON.parse(res);
          showToast(r.message || (r.success ? 'Berhasil direset' : 'Gagal reset'), r.success ? 'success' : 'error');
          if (r.success && r.data) {
            if (r.data.effectiveMatrix) roleMatrixDraft = JSON.parse(JSON.stringify(r.data.effectiveMatrix));
            if (r.data.currentUserAkses && typeof userAkses !== 'undefined') {
              userAkses = r.data.currentUserAkses;
              if (typeof window.applyMenuAccessVisibility === 'function') window.applyMenuAccessVisibility();
            }
            renderRoleMatrixTable();
          }
        } catch (e) {
          showToast('Respon server tidak valid', 'error');
        }
      })
      .withFailureHandler(function(err) {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-undo mr-1"></i> Reset Default'; }
        showToast('Gagal reset: ' + ((err && err.message) || err), 'error');
      })
      .resetRoleAccessMatrix(discoveredKeys);
  };

  if (typeof confirmDelete === 'function') {
    confirmDelete('Kembalikan seluruh matriks hak akses ke pengaturan default awal?', doReset);
  } else {
    doReset();
  }
}