var _iuranData = [];
  var _currentPeriode = '';
  var _tarifInfoBulan = null;
  var _allKKList = [];
  var _currentRiwayatIdKK = '';
  var _isEditBayar = false;

  function formatInputDate(val) {
    if (!val) return '';
    var s = String(val).trim();
    var p = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (p) return p[3] + '-' + p[2].padStart(2, '0') + '-' + p[1].padStart(2, '0');
    var iso = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (iso) return iso[1] + '-' + iso[2].padStart(2, '0') + '-' + iso[3].padStart(2, '0');
    var d = new Date(val);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  window.initIuranPage = function() {
    initHalamanIuran();
  };

  // Langsung jalankan jika disematkan dinamis atau via DOMContentLoaded
  // Inisialisasi dikendalikan oleh window.initIuranPage() via renderPage('iuran')

  function setIuranBulanIni() {
    var d = new Date();
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var selB = document.getElementById('iuran-filter-bulan');
    var selT = document.getElementById('iuran-filter-tahun');
    if (selB) selB.value = mm;
    if (selT) selT.value = String(yyyy);
    _currentPeriode = mm + '-' + yyyy;
    loadIuranPeriode(_currentPeriode);
  }
  window.setIuranBulanIni = setIuranBulanIni;

  function onChangeBulanTahunIuran() {
    var selB = document.getElementById('iuran-filter-bulan');
    var selT = document.getElementById('iuran-filter-tahun');
    var d = new Date();
    var mm = (selB && selB.value) ? selB.value : String(d.getMonth() + 1).padStart(2, '0');
    var yyyy = (selT && selT.value) ? selT.value : String(d.getFullYear());
    _currentPeriode = mm + '-' + yyyy;
    loadIuranPeriode(_currentPeriode);
  }
  window.onChangeBulanTahunIuran = onChangeBulanTahunIuran;

  function initHalamanIuran() {
    try {
      var canManage = window.canUserManageModule ? window.canUserManageModule('iuran') : (typeof hasAccess === 'function' ? hasAccess('iuran', 'add') : true);
      if (!canManage) {
        var elAtur = document.getElementById('btn-atur-tarif-iuran');
        if (elAtur) elAtur.style.display = 'none';
        var elCatat = document.getElementById('btn-catat-transaksi-iuran');
        if (elCatat) elCatat.style.display = 'none';
        var elPost = document.getElementById('btn-posting-kas');
        if (elPost) elPost.style.display = 'none';
        var elBatal = document.getElementById('btn-batal-posting');
        if (elBatal) elBatal.style.display = 'none';
        var elPotong = document.getElementById('btn-laporan-potong-tabungan');
        if (elPotong) elPotong.style.display = 'none';
      }
    } catch(e) {}

    var d = new Date();
    var yyyy = d.getFullYear();
    var mm = String(d.getMonth() + 1).padStart(2, '0');

    // Inisialisasi dropdown bulan & tahun berjalan
    var selBulan = document.getElementById('iuran-filter-bulan');
    if (selBulan) selBulan.value = mm;

    var selectThn = document.getElementById('iuran-filter-tahun');
    if (selectThn) {
      selectThn.value = String(yyyy);
    }

    _currentPeriode = mm + '-' + yyyy;

    // Langsung muat data iuran periode berjalan
    loadIuranPeriode(_currentPeriode);

    // Ambil data master KK di background jika diperlukan oleh modal tarif
    loadDaftarWargaMaster();
  }

  function onChangePeriodeIuran() {
    onChangeBulanTahunIuran();
  }

  function loadDaftarWargaMaster(callback) {
    if (typeof google === 'undefined' || !google.script) return;
    google.script.run
      .withSuccessHandler(function(res) {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          _allKKList = r.data || [];
        }
        if (callback) callback();
      })
      .withFailureHandler(function() {
        if (callback) callback();
      })
      .getAllWarga();
  }

  function loadIuranPeriode(periode) {
    if (!periode) {
      var d = new Date();
      var yyyy = d.getFullYear();
      var mm = String(d.getMonth() + 1).padStart(2, '0');
      periode = mm + '-' + yyyy;
    }

    // Normalisasi periode ke MM-YYYY
    var normPeriode = String(periode).trim();
    if (normPeriode.indexOf('-') !== -1) {
      var p = normPeriode.split('-');
      if (p[0].length === 4 && p[1].length <= 2) {
        // dari YYYY-MM -> MM-YYYY
        normPeriode = String(p[1]).padStart(2, '0') + '-' + p[0];
      } else if (p[0].length <= 2 && p[1].length === 4) {
        normPeriode = String(p[0]).padStart(2, '0') + '-' + p[1];
      }
    }
    _currentPeriode = normPeriode;

    // Sinkronkan input type="month" (format: YYYY-MM)
    var elPeriodeInput = document.getElementById('iuran-filter-periode');
    if (elPeriodeInput && normPeriode.indexOf('-') !== -1) {
      var spl = normPeriode.split('-');
      elPeriodeInput.value = spl[1] + '-' + spl[0];
    }
    var selB = document.getElementById('iuran-filter-bulan');
    var selT = document.getElementById('iuran-filter-tahun');
    if (selB && selT && normPeriode.indexOf('-') !== -1) {
      var spl2 = normPeriode.split('-');
      selB.value = spl2[0];
      selT.value = spl2[1];
    }

    var tbody = document.getElementById('tbody-iuran');
    var labelTabel = document.getElementById('label-periode-tabel');
    if (labelTabel) {
      labelTabel.textContent = 'Periode ' + normPeriode;
    }
    periode = normPeriode;

    // Cek cache sessionStorage untuk render instant (0ms)
    var cachedData = null;
    try {
      var raw = sessionStorage.getItem('RT_CACHE_IURAN_' + periode);
      if (raw) cachedData = JSON.parse(raw);
    } catch(e) {}

    if (cachedData && cachedData.data) {
      _iuranData = cachedData.data || [];
      _tarifInfoBulan = cachedData.tarif_info;
      if (cachedData.warga_list && cachedData.warga_list.length > 0) {
        _allKKList = cachedData.warga_list;
      }
      updateSummaryCards(cachedData.summary, cachedData.is_posted);
      updatePostingUI(cachedData.is_posted);
      updateTagihanButtonUI(cachedData.has_tagihan, cachedData.is_posted);
      filterTabelIuran();
    } else if (tbody) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center py-12 text-gray-400"><i class="fa-solid fa-spinner fa-spin text-2xl mb-2 text-teal-600 block"></i>Memuat tagihan iuran seluruh warga (' + periode + ')...</td></tr>';
    }

    var fetchTimer = setTimeout(function() {
      if (tbody && tbody.innerHTML.indexOf('fa-spinner') !== -1) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-amber-600 font-semibold">' +
          '<i class="fa-solid fa-triangle-exclamation text-2xl mb-2 block"></i>' +
          'Waktu tunggu server habis. Silakan klik tombol di bawah untuk mencoba kembali.<br>' +
          '<button onclick="loadIuranPeriode(\'' + periode + '\')" class="mt-3 px-4 py-1.5 bg-teal-600 text-white rounded-xl text-xs font-bold hover:bg-teal-700 transition cursor-pointer shadow-xs"><i class="fa-solid fa-rotate-right mr-1"></i> Muat Ulang Tagihan</button>' +
          '</td></tr>';
      }
    }, 15000);

    google.script.run
      .withSuccessHandler(function(res) {
        clearTimeout(fetchTimer);
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (!r.success) {
          if (!cachedData) {
            showToast(r.message, 'error');
            if (tbody) {
              tbody.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-rose-500 font-semibold">' + esc(r.message) + '</td></tr>';
            }
          }
          return;
        }

        var result = r.data;
        try { sessionStorage.setItem('RT_CACHE_IURAN_' + periode, JSON.stringify(result)); } catch(e) {}

        _iuranData = result.data || [];
        _tarifInfoBulan = result.tarif_info;
        if (result.warga_list && result.warga_list.length > 0) {
          _allKKList = result.warga_list;
        }

        updateSummaryCards(result.summary, result.is_posted);
        updatePostingUI(result.is_posted);
        updateTagihanButtonUI(result.has_tagihan, result.is_posted);
        filterTabelIuran();
      })
      .withFailureHandler(function(err) {
        clearTimeout(fetchTimer);
        var msg = (err && err.message) ? err.message : String(err);
        showToast('Gagal memuat iuran: ' + msg, 'error');
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-rose-500 font-semibold">' +
            '<i class="fa-solid fa-triangle-exclamation text-2xl mb-2 block"></i>' +
            'Gagal memuat data iuran: ' + esc(msg) + '<br>' +
            '<button onclick="loadIuranPeriode(\'' + periode + '\')" class="mt-3 px-3 py-1 bg-teal-600 text-white rounded-lg text-xs hover:bg-teal-700 transition">Coba Lagi</button>' +
            '</td></tr>';
        }
      })
      .getIuranBulanan(periode);
  }

  function updateSummaryCards(summary, isPosted) {
    if (!summary) return;
    var sKK = document.getElementById('stat-total-kk'); if (sKK) sKK.textContent = summary.total_kk || 0;
    var sLunas = document.getElementById('stat-total-lunas'); if (sLunas) sLunas.textContent = summary.total_lunas || 0;
    var sBelum = document.getElementById('stat-total-belum-bayar'); if (sBelum) sBelum.textContent = summary.total_belum_bayar || 0;
    var sTung = document.getElementById('stat-total-tunggakan'); if (sTung) sTung.textContent = summary.total_tunggakan || 0;
    var sDisp = document.getElementById('stat-total-dispensasi'); if (sDisp) sDisp.textContent = summary.total_dispensasi || 0;
    var sTag = document.getElementById('stat-total-tagihan'); if (sTag) sTag.textContent = 'Rp ' + Number(summary.total_tagihan || 0).toLocaleString('id-ID');
    var sTer = document.getElementById('stat-total-terbayar'); if (sTer) sTer.textContent = 'Rp ' + Number(summary.total_terbayar || 0).toLocaleString('id-ID');
  }

  function updateTagihanButtonUI(hasTagihan, isPosted) {
    var btnPdf = document.getElementById('btn-ekspor-pdf-iuran');
    var dot = document.getElementById('dot-status-tagihan');
    var textStatus = document.getElementById('text-status-tagihan');

    if (hasTagihan) {
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-emerald-500';
      if (textStatus) textStatus.textContent = 'Tagihan bulan ' + _currentPeriode + ' aktif';
      if (btnPdf) {
        btnPdf.disabled = false;
        btnPdf.classList.remove('opacity-50', 'cursor-not-allowed');
        btnPdf.title = 'Ekspor data tagihan periode ' + _currentPeriode + ' ke dokumen PDF';
      }
    } else {
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-amber-400';
      if (textStatus) textStatus.textContent = 'Belum ada tagihan disimpan untuk bulan ' + _currentPeriode;
      if (btnPdf) {
        btnPdf.disabled = true;
        btnPdf.classList.add('opacity-50', 'cursor-not-allowed');
        btnPdf.title = 'Atur tarif terlebih dahulu untuk membuat tagihan sebelum ekspor PDF';
      }
    }

    if (isPosted) {
      if (textStatus) textStatus.textContent = 'Terkunci (Sudah Diposting ke Arus Kas)';
      if (dot) dot.className = 'w-2 h-2 rounded-full bg-teal-600';
    }
  }

  function updatePostingUI(isPosted) {
    var badge = document.getElementById('badge-posting-status');
    var btnPosting = document.getElementById('btn-posting-kas');
    var btnBatalPosting = document.getElementById('btn-batal-posting');
    var alertPosting = document.getElementById('alert-posting-info');

    var roleStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) ? String(currentUser.role).toLowerCase().trim() : '';
    var jabStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.jabatan) ? String(currentUser.jabatan).toLowerCase().trim() : '';
    var canBatalPosting = (roleStr === 'super admin' || roleStr === 'admin' || roleStr === 'ketua rt' || roleStr === 'bendahara' || jabStr.indexOf('ketua') !== -1 || jabStr.indexOf('bendahara') !== -1);
    var canPosting = (roleStr === 'super admin' || roleStr === 'admin' || roleStr === 'ketua rt' || roleStr === 'bendahara');

    if (isPosted) {
      badge.className = 'px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200';
      badge.innerHTML = '<i class="fa-solid fa-lock mr-1"></i> Diposting ke Kas';

      if (btnPosting) btnPosting.classList.add('hidden');
      if (btnBatalPosting) {
        if (canBatalPosting) {
          btnBatalPosting.classList.remove('hidden');
          btnBatalPosting.disabled = false;
        } else {
          btnBatalPosting.classList.add('hidden');
        }
      }

      var btnBatalHtml = canBatalPosting ? (
        '<button type="button" onclick="openModalBatalPosting()" class="self-start sm:self-auto px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-sm transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap">' +
          '<i class="fa-solid fa-rotate-left"></i> Batalkan Posting' +
        '</button>'
      ) : '';

      alertPosting.className = 'p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs bg-emerald-50 border-emerald-200 text-emerald-800';
      alertPosting.innerHTML =
        '<div class="flex items-center gap-3">' +
          '<i class="fa-solid fa-lock text-emerald-600 text-base"></i>' +
          '<div><span class="font-bold">Periode Ini Telah Diposting ke Arus Kas:</span> Seluruh tarif dan iuran reguler terkunci untuk menjaga keakuratan buku kas.' + (canBatalPosting ? ' Jika terdapat penyesuaian, Super Admin, Ketua RT, atau Bendahara dapat melakukan <strong>Batalkan Posting</strong>.' : '') + '</div>' +
        '</div>' +
        btnBatalHtml;
    } else {
      badge.className = 'px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-700 border border-amber-200';
      badge.innerHTML = '<i class="fa-solid fa-clock mr-1"></i> Belum Diposting';

      if (btnPosting) {
        if (canPosting) {
          btnPosting.classList.remove('hidden');
          btnPosting.disabled = false;
          btnPosting.className = 'flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 text-white rounded-xl hover:bg-teal-700 text-xs sm:text-sm font-semibold transition shadow-sm cursor-pointer';
          btnPosting.innerHTML = '<i class="fa-solid fa-receipt"></i> Posting Iuran ke Kas';
        } else {
          btnPosting.classList.add('hidden');
        }
      }
      if (btnBatalPosting) btnBatalPosting.classList.add('hidden');

      alertPosting.className = 'p-3 rounded-xl border flex items-center justify-between gap-3 text-xs bg-amber-50 border-amber-200 text-amber-800';
      alertPosting.innerHTML = '<div class="flex items-center gap-3"><i class="fa-solid fa-circle-info text-amber-600 text-base"></i><div><span class="font-bold">Periode Belum Diposting:</span> Besar tarif dan entri iuran masih dapat disesuaikan. Setelah selesai pencatatan bulan ini, klik <strong>"Posting Iuran ke Kas"</strong> untuk mengunci dan membukukan pemasukan kas secara otomatis.</div></div>';
    }
  }

  function renderTabelIuran(list) {
    var tbody = document.getElementById('tbody-iuran');
    if (!tbody) return;

    if (!list || list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center py-12 text-gray-400">' +
        '<i class="fa-solid fa-file-invoice text-3xl mb-2 text-gray-300 block"></i>' +
        '<span class="font-semibold text-gray-600 block mb-1">Belum ada tagihan iuran yang dimuat untuk periode ini.</span>' +
        '<span class="text-xs text-gray-400">Silakan klik tombol <strong>"Atur Tarif"</strong> di atas untuk menerapkan tarif dan memunculkan tagihan otomatis untuk seluruh KK.</span>' +
        '</td></tr>';
      return;
    }

    var html = '';
    list.forEach(function(item) {
      var isPosted = (item.status_posting === 'Diposting');

      // Status Badge
      var statusBadge = '';
      if (item.status === 'Lunas') {
        statusBadge = '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800"><i class="fa-solid fa-check text-[9px] mr-1"></i> Lunas</span>';
      } else if (item.status === 'Dispensasi') {
        statusBadge = '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800"><i class="fa-solid fa-shield-heart text-[9px] mr-1"></i> Bebas Iuran</span>';
      } else if (item.status === 'Belum Bayar') {
        statusBadge = '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200"><i class="fa-solid fa-clock text-[9px] mr-1"></i> Belum Bayar</span>';
      } else {
        // Tunggakan / Kurang Bayar: Wajib sebutkan pada pos apa sebesar berapa!
        var rincianStr = '';
        if (item.rincian_tunggakan && item.rincian_tunggakan.length > 0) {
          rincianStr = '<div class="mt-1 text-[10px] text-rose-600 font-semibold space-y-0.5">';
          item.rincian_tunggakan.forEach(function(r) {
            rincianStr += '<div>• ' + esc(r) + '</div>';
          });
          rincianStr += '</div>';
        }
        var labelStatus = (item.total_dibayar > 0) ? 'Kurang Bayar' : 'Menunggak';
        statusBadge = '<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800"><i class="fa-solid fa-triangle-exclamation text-[9px] mr-1"></i> ' + labelStatus + '</span>' + rincianStr;
      }

      // Status Posting Badge
      var postingBadge = isPosted
        ? '<span class="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200"><i class="fa-solid fa-lock text-[8px] mr-1"></i> Diposting</span>'
        : '<span class="text-[10px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">Belum Diposting</span>';

      // Tombol Aksi (Sesuai aturan posting, edit transaksi, dan RBAC)
      var btnAksi = '<div class="flex items-center justify-center gap-1.5 flex-wrap">';
      var isPotongTabungan = (String(item.metode_bayar || '').toLowerCase().indexOf('tabungan') !== -1);

      // Proteksi RBAC: Pengurus berwenang (Super Admin, Ketua RT, Bendahara)
      var roleStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) ? String(currentUser.role).toLowerCase().trim() : '';
      var jabStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.jabatan) ? String(currentUser.jabatan).toLowerCase().trim() : '';
      var canManageIuran = (roleStr === 'super admin' || roleStr === 'admin' || roleStr === 'ketua rt' || roleStr === 'bendahara' || jabStr.indexOf('ketua') !== -1 || jabStr.indexOf('bendahara') !== -1);

      if (canManageIuran) {
        if (!isPosted) {
          // Status Belum Diposting:
          if (item.total_dibayar === 0 && item.status !== 'Dispensasi') {
            // Belum ada transaksi: tombol Bayar
            btnAksi += '<button onclick="openModalBayarIuran(\'' + item.id_iuran + '\', false)" title="Bayar Iuran Bulan Ini" class="px-2.5 py-1 bg-teal-600 text-white rounded-lg hover:bg-teal-700 text-[11px] font-semibold transition cursor-pointer flex items-center gap-1"><i class="fa-solid fa-money-bill-wave"></i> Bayar</button>';
          } else if (item.total_dibayar > 0) {
            // Sudah ada transaksi pembayaran:
            if (isPotongTabungan) {
              // Sesuai aturan: Pembayaran dengan potong tabungan TIDAK BISA DIEDIT, hanya bisa dihapus/dibatalkan sebelum posting
              btnAksi += '<button onclick="konfirmasiHapusPembayaran(\'' + item.id_iuran + '\', \'' + esc(item.nama_kk) + '\')" title="Batalkan Pembayaran (Kembalikan Saldo Tabungan)" class="px-2.5 py-1 text-rose-700 hover:text-white hover:bg-rose-600 bg-rose-50 border border-rose-200 rounded-lg text-[11px] font-semibold transition cursor-pointer flex items-center gap-1"><i class="fa-solid fa-ban"></i> Batalkan</button>';
            } else {
              // Pembayaran Cash / Tunai: bisa diedit dan dihapus selama belum diposting
              btnAksi += '<button onclick="openModalBayarIuran(\'' + item.id_iuran + '\', true)" title="Edit Transaksi Pembayaran (Tunai)" class="px-2.5 py-1 bg-amber-500 text-white rounded-lg hover:bg-amber-600 text-[11px] font-semibold transition cursor-pointer flex items-center gap-1"><i class="fa-solid fa-pen-to-square"></i> Edit</button>';
              btnAksi += '<button onclick="konfirmasiHapusPembayaran(\'' + item.id_iuran + '\', \'' + esc(item.nama_kk) + '\')" title="Batalkan / Hapus Transaksi Pembayaran" class="p-1.5 text-rose-500 hover:text-white hover:bg-rose-600 bg-rose-50 rounded-lg transition cursor-pointer"><i class="fa-solid fa-trash text-xs"></i></button>';
            }
          }
        } else {
          // Status Sudah Diposting: Edit dan Hapus dikunci total, hanya Bayar Tunggakan jika masih ada sisa
          if (item.total_sisa > 0) {
            btnAksi += '<button onclick="openModalBayarTunggakan(\'' + item.id_iuran + '\')" title="Bayar Tunggakan Pos" class="px-2.5 py-1 bg-rose-600 text-white rounded-lg hover:bg-rose-700 text-[11px] font-semibold transition cursor-pointer flex items-center gap-1"><i class="fa-solid fa-hand-holding-dollar"></i> Bayar Tunggakan</button>';
          }
        }
      }

      // Tombol Riwayat selalu ada untuk semua user (Warga dan Pengurus)
      btnAksi += '<button type="button" onclick="bukaRiwayatIuranKK(\'' + item.id_kk + '\', \'' + esc(item.nama_kk) + '\')" title="Lihat Riwayat Iuran KK" class="px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold transition cursor-pointer inline-flex items-center gap-1.5 shadow-xs"><i class="fa-solid fa-clock-rotate-left text-[11px]"></i> Riwayat</button>';

      btnAksi += '</div>';

      // Rincian pos tooltip/text
      var rincianPosStr = 'RT: ' + Number(item.pos_rt || 0).toLocaleString('id-ID') + ' | Sos: ' + Number(item.pos_sosial || 0).toLocaleString('id-ID') + ' | 17an: ' + Number(item.pos_17an || 0).toLocaleString('id-ID') + ' | Lain: ' + Number(item.pos_lain || 0).toLocaleString('id-ID');

      var infoMetode = item.metode_bayar ? (' <span class="text-[9px] text-teal-600 font-semibold block">(' + esc(item.metode_bayar) + ')</span>') : '';

      var jandaBadge = '';
      if (item.tipe_iuran === 'Janda' || (item.keterangan && item.keterangan.indexOf('Janda') !== -1)) {
        jandaBadge = '<span class="text-[9px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-full ml-1">Tarif Khusus (Janda)</span>';
      }

      html += '<tr class="hover:bg-gray-50/70 transition">' +
        '<td class="py-3 px-4">' +
          '<div class="font-bold text-gray-800 flex items-center gap-1.5 flex-wrap">' +
            '<i class="fa-solid fa-user text-xs text-teal-600"></i>' +
            '<span>' + esc(item.nama_kk) + '</span>' +
            jandaBadge +
          '</div>' +
          '<div class="text-[11px] text-gray-500 mt-1 flex items-center gap-1.5 flex-wrap">' +
            '<span class="inline-block px-1.5 py-0.5 bg-gray-100 rounded text-gray-600 font-medium">Rumah: ' + esc(item.no_rumah || '-') + '</span>' +
            (item.id_kk ? '<span class="text-[10px] text-gray-400">(' + esc(item.id_kk) + ')</span>' : '') +
          '</div>' +
        '</td>' +
        '<td class="py-3 px-3 font-semibold text-gray-600">' + esc(item.periode) + '</td>' +
        '<td class="py-3 px-3 text-right">' +
          '<div class="font-bold text-gray-800">Rp ' + Number(item.total_tarif || 0).toLocaleString('id-ID') + '</div>' +
          '<div class="text-[9px] text-gray-400" title="' + rincianPosStr + '">' + rincianPosStr + '</div>' +
        '</td>' +
        '<td class="py-3 px-3 text-right font-semibold text-teal-700">' +
          'Rp ' + Number(item.total_dibayar || 0).toLocaleString('id-ID') +
          infoMetode +
        '</td>' +
        '<td class="py-3 px-3 text-gray-600">' + (item.tgl_bayar ? formatTglIndo(item.tgl_bayar) : '-') + '</td>' +
        '<td class="py-3 px-3">' + statusBadge + '</td>' +
        '<td class="py-3 px-3">' + postingBadge + '</td>' +
        '<td class="py-3 px-4 text-center">' + btnAksi + '</td>' +
      '</tr>';
    });

    tbody.innerHTML = html;
  }

  function filterTabelIuran() {
    var elCari = document.getElementById('cari-iuran-warga');
    var elStatus = document.getElementById('filter-status-iuran');
    var q = (elCari && elCari.value) ? elCari.value.toLowerCase().trim() : '';
    var status = (elStatus && elStatus.value) ? elStatus.value : 'Semua';

    if (!_iuranData || !Array.isArray(_iuranData)) {
      renderTabelIuran([]);
      return;
    }

    var filtered = _iuranData.filter(function(item) {
      if (!item) return false;
      var namaKK = String(item.nama_kk || '').toLowerCase();
      var noRumah = String(item.no_rumah || '').toLowerCase();
      var idKK = String(item.id_kk || '').toLowerCase();

      var matchQ = !q ||
                   namaKK.indexOf(q) !== -1 ||
                   noRumah.indexOf(q) !== -1 ||
                   idKK.indexOf(q) !== -1;

      var matchStatus = (status === 'Semua') ||
                        (item.status === status) ||
                        (status === 'Tunggakan' && (item.status === 'Tunggakan' || item.status === 'Kurang Bayar' || item.status === 'Menunggak')) ||
                        (status === 'Dispensasi' && (item.status === 'Dispensasi' || item.status === 'Bebas Iuran'));

      return matchQ && matchStatus;
    });

    renderTabelIuran(filtered);
  }

  // ══════════════════════════════════════════════════════════════════
  // MODAL ATUR TARIF BULANAN & TARIF KHUSUS
  // ══════════════════════════════════════════════════════════════════
  function openModalAturTarif() {
    document.getElementById('label-periode-tarif').textContent = 'Penerapan Tarif untuk Periode ' + _currentPeriode;

    // Load default dari setting bulan lalu / info tersimpan
    var info = _tarifInfoBulan || { pos_rt: 25000, pos_sosial: 10000, pos_17an: 10000, pos_lain: 5000, tarif_khusus: {} };

    document.getElementById('tarif-pos-rt').value = (info.pos_rt !== undefined && info.pos_rt !== null) ? info.pos_rt : 25000;
    document.getElementById('tarif-pos-sosial').value = (info.pos_sosial !== undefined && info.pos_sosial !== null) ? info.pos_sosial : 10000;
    document.getElementById('tarif-pos-17an').value = (info.pos_17an !== undefined && info.pos_17an !== null) ? info.pos_17an : 10000;
    document.getElementById('tarif-pos-lain').value = (info.pos_lain !== undefined && info.pos_lain !== null) ? info.pos_lain : 5000;

    hitungTotalTarifModal();
    renderTarifKhususRows(info.tarif_khusus || {});

    openModal('modal-atur-tarif');
  }

  function hitungTotalTarifModal() {
    var rt = Number(document.getElementById('tarif-pos-rt').value || 0);
    var sos = Number(document.getElementById('tarif-pos-sosial').value || 0);
    var p17 = Number(document.getElementById('tarif-pos-17an').value || 0);
    var lain = Number(document.getElementById('tarif-pos-lain').value || 0);
    var total = rt + sos + p17 + lain;
    document.getElementById('label-total-tarif-standar').textContent = 'Rp ' + total.toLocaleString('id-ID');
  }

  function renderTarifKhususRows(tarifKhususObj) {
    var container = document.getElementById('container-tarif-khusus');
    container.innerHTML = '';

    var keys = Object.keys(tarifKhususObj);
    if (keys.length === 0) {
      container.innerHTML = '<p class="text-xs text-gray-400 italic">Belum ada warga dengan tarif khusus.</p>';
      return;
    }

    keys.forEach(function(idKK) {
      var item = tarifKhususObj[idKK];
      container.appendChild(createTarifKhususElement(idKK, item));
    });
  }

  function tambahBarisTarifKhusus() {
    var container = document.getElementById('container-tarif-khusus');
    if (container.querySelector('p.italic')) {
      container.innerHTML = '';
    }
    container.appendChild(createTarifKhususElement('', { pos_rt: 0, pos_sosial: 0, pos_17an: 0, pos_lain: 0 }));
  }

  var _activeTarifKhususRow = null;

  function createTarifKhususElement(selectedIdKK, valObj) {
    var div = document.createElement('div');
    div.className = 'tarif-khusus-row p-2.5 bg-gray-50 rounded-xl border border-gray-200 grid grid-cols-2 sm:grid-cols-12 gap-2 items-end';

    var selectedLabel = '';
    if (selectedIdKK && _allKKList && _allKKList.length > 0) {
      var foundKK = _allKKList.find(function(kk) {
        return (kk.ID_KK || kk.id || kk.No_KK) === selectedIdKK;
      });
      if (foundKK) {
        var extra = (foundKK.Bebas_Iuran === 'Janda' || String(foundKK.Bebas_Iuran).indexOf('Janda') !== -1) ? ' [Tarif Khusus Janda]' : (foundKK.Bebas_Iuran === 'Ya' ? ' [Bebas Iuran]' : '');
        selectedLabel = (foundKK.Nama_Kepala || foundKK.Nama_Warga || '') + ' (' + (foundKK.No_Rumah || '-') + ')' + extra;
      } else {
        selectedLabel = selectedIdKK;
      }
    }

    div.innerHTML =
      '<div class="col-span-2 sm:col-span-4">' +
        '<label class="block text-[10px] font-semibold text-gray-600 mb-0.5">Warga (Kepala Keluarga)</label>' +
        '<input type="hidden" class="tk-id-kk" value="' + esc(selectedIdKK || '') + '">' +
        '<div class="flex items-center gap-1">' +
          '<input type="text" readonly value="' + esc(selectedLabel) + '" placeholder="Klik Cari Warga..." ' +
                 'onclick="openModalCariKKTarif(this.closest(\'.tarif-khusus-row\'))" ' +
                 'class="tk-nama-kk flex-1 min-w-0 text-xs border border-gray-300 rounded-lg px-2 py-1 bg-white font-semibold text-gray-800 cursor-pointer">' +
          '<button type="button" onclick="openModalCariKKTarif(this.closest(\'.tarif-khusus-row\'))" ' +
                  'class="px-2 py-1 text-[11px] font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-300 rounded-lg transition flex items-center gap-1 whitespace-nowrap cursor-pointer shrink-0" title="Cari Kepala Keluarga">' +
            '<i class="fa-solid fa-magnifying-glass text-teal-600"></i> Cari' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="sm:col-span-2">' +
        '<label class="block text-[10px] font-semibold text-gray-600 mb-0.5">Kas RT</label>' +
        '<input type="number" min="0" value="' + (valObj.pos_rt || 0) + '" class="tk-pos-rt w-full text-xs border border-gray-300 rounded-lg px-2 py-1">' +
      '</div>' +
      '<div class="sm:col-span-2">' +
        '<label class="block text-[10px] font-semibold text-gray-600 mb-0.5">Sosial</label>' +
        '<input type="number" min="0" value="' + (valObj.pos_sosial || 0) + '" class="tk-pos-sosial w-full text-xs border border-gray-300 rounded-lg px-2 py-1">' +
      '</div>' +
      '<div class="sm:col-span-2">' +
        '<label class="block text-[10px] font-semibold text-gray-600 mb-0.5">17-an</label>' +
        '<input type="number" min="0" value="' + (valObj.pos_17an || 0) + '" class="tk-pos-17an w-full text-xs border border-gray-300 rounded-lg px-2 py-1">' +
      '</div>' +
      '<div class="col-span-2 sm:col-span-2 flex items-center gap-1">' +
        '<div class="flex-1 min-w-0">' +
          '<label class="block text-[10px] font-semibold text-gray-600 mb-0.5">Lain-lain</label>' +
          '<input type="number" min="0" value="' + (valObj.pos_lain || 0) + '" class="tk-pos-lain w-full text-xs border border-gray-300 rounded-lg px-2 py-1">' +
        '</div>' +
        '<button type="button" onclick="this.closest(\'.tarif-khusus-row\').remove()" class="text-rose-500 hover:text-rose-700 p-1.5 mt-3 text-xs cursor-pointer shrink-0" title="Hapus">' +
          '<i class="fa-solid fa-trash-can"></i>' +
        '</button>' +
      '</div>';

    return div;
  }

  function openModalCariKKTarif(rowEl) {
    _activeTarifKhususRow = rowEl || null;
    var inp = document.getElementById('cari-kk-tarif-input');
    if (inp) inp.value = '';
    filterCariKKTarif();
    openModal('modal-cari-kk-tarif');
    setTimeout(function() {
      var searchEl = document.getElementById('cari-kk-tarif-input');
      if (searchEl) searchEl.focus();
    }, 100);
  }

  function filterCariKKTarif() {
    var container = document.getElementById('list-cari-kk-tarif-container');
    if (!container) return;
    var q = (document.getElementById('cari-kk-tarif-input') ? document.getElementById('cari-kk-tarif-input').value : '').toLowerCase().trim();

    var usedIds = {};
    document.querySelectorAll('.tarif-khusus-row').forEach(function(r) {
      if (r === _activeTarifKhususRow) return;
      var val = r.querySelector('.tk-id-kk') ? r.querySelector('.tk-id-kk').value : '';
      if (val) usedIds[val] = true;
    });

    var filtered = (_allKKList || []).filter(function(kk) {
      var nama = String(kk.Nama_Kepala || kk.Nama_Warga || '').toLowerCase();
      var rumah = String(kk.No_Rumah || '').toLowerCase();
      var idKK = String(kk.ID_KK || kk.id || kk.No_KK || '').toLowerCase();
      var noKK = String(kk.No_KK || '').toLowerCase();
      return !q || nama.indexOf(q) !== -1 || rumah.indexOf(q) !== -1 || idKK.indexOf(q) !== -1 || noKK.indexOf(q) !== -1;
    });

    if (filtered.length === 0) {
      container.innerHTML = '<div class="py-8 text-center text-xs text-gray-400 italic">Tidak ada Kepala Keluarga yang cocok dengan pencarian.</div>';
      return;
    }

    var html = '';
    filtered.forEach(function(kk) {
      var id = kk.ID_KK || kk.id || kk.No_KK || '';
      var nama = kk.Nama_Kepala || kk.Nama_Warga || '-';
      var rumah = kk.No_Rumah || '-';
      var isUsed = !!usedIds[id];
      var badge = '';
      if (kk.Bebas_Iuran === 'Ya') {
        badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700">Bebas Iuran</span>';
      } else if (kk.Bebas_Iuran === 'Janda' || String(kk.Bebas_Iuran || '').indexOf('Janda') !== -1) {
        badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700">Tarif Khusus Janda</span>';
      }

      var actionBtn = isUsed
        ? '<span class="text-[11px] font-semibold text-gray-400 bg-gray-100 px-2.5 py-1 rounded-lg border border-gray-200">Sudah Dipilih</span>'
        : '<button type="button" onclick="pilihKKUntukTarifKhusus(\'' + esc(id) + '\')" class="px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold cursor-pointer flex items-center gap-1 shadow-xs shrink-0"><i class="fa-solid fa-check"></i> Pilih</button>';

      html +=
        '<div class="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-teal-50/50 transition rounded-xl">' +
          '<div class="min-w-0">' +
            '<div class="flex items-center gap-2 flex-wrap">' +
              '<span class="font-bold text-xs text-gray-800">' + esc(nama) + '</span>' +
              badge +
            '</div>' +
            '<div class="text-[11px] text-gray-500 mt-0.5">Rumah: ' + esc(rumah) + ' • ID: ' + esc(id) + '</div>' +
          '</div>' +
          actionBtn +
        '</div>';
    });

    container.innerHTML = html;
  }

  function pilihKKUntukTarifKhusus(idKK) {
    if (!_activeTarifKhususRow) {
      closeModal('modal-cari-kk-tarif');
      return;
    }
    var kk = (_allKKList || []).find(function(item) {
      return (item.ID_KK || item.id || item.No_KK) === idKK;
    });
    if (kk) {
      var extra = (kk.Bebas_Iuran === 'Janda' || String(kk.Bebas_Iuran).indexOf('Janda') !== -1) ? ' [Tarif Khusus Janda]' : (kk.Bebas_Iuran === 'Ya' ? ' [Bebas Iuran]' : '');
      var label = (kk.Nama_Kepala || kk.Nama_Warga || '') + ' (' + (kk.No_Rumah || '-') + ')' + extra;
      var elId = _activeTarifKhususRow.querySelector('.tk-id-kk');
      var elNama = _activeTarifKhususRow.querySelector('.tk-nama-kk');
      if (elId) elId.value = idKK;
      if (elNama) elNama.value = label;
    }
    closeModal('modal-cari-kk-tarif');
  }

  function savePengaturanTarif(e) {
    if (e) e.preventDefault();

    var tarifStandard = {
      pos_rt: Number(document.getElementById('tarif-pos-rt').value || 0),
      pos_sosial: Number(document.getElementById('tarif-pos-sosial').value || 0),
      pos_17an: Number(document.getElementById('tarif-pos-17an').value || 0),
      pos_lain: Number(document.getElementById('tarif-pos-lain').value || 0)
    };

    // Kumpulkan tarif khusus
    var tarifKhususObj = {};
    var rows = document.querySelectorAll('.tarif-khusus-row');
    rows.forEach(function(row) {
      var idKK = row.querySelector('.tk-id-kk').value;
      if (idKK) {
        var elLain = row.querySelector('.tk-pos-lain');
        tarifKhususObj[idKK] = {
          pos_rt: Number(row.querySelector('.tk-pos-rt').value || 0),
          pos_sosial: Number(row.querySelector('.tk-pos-sosial').value || 0),
          pos_17an: Number(row.querySelector('.tk-pos-17an').value || 0),
          pos_lain: elLain ? Number(elLain.value || 0) : 0
        };
      }
    });

    var btn = document.getElementById('btn-submit-tarif');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Menyimpan...';

    google.script.run
      .withSuccessHandler(function(res) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-save mr-1"></i> Simpan & Terapkan Tarif Bulan Ini';
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success) {
          showToast('Tarif berhasil disimpan dan diterapkan', 'success');
          closeModal('modal-atur-tarif');
          loadIuranPeriode(_currentPeriode);
        } else {
          showToast(r.message, 'error');
        }
      })
      .withFailureHandler(function(err) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-save mr-1"></i> Simpan & Terapkan Tarif Bulan Ini';
        showToast(err.message, 'error');
      })
      .saveTarifBulan(_currentPeriode, tarifStandard, tarifKhususObj);
  }

  // ══════════════════════════════════════════════════════════════════
  // FITUR: EKSPOR DATA TAGIHAN IURAN KE PDF
  // Mengonversi daftar tagihan iuran periode terpilih ke dokumen PDF resmi
  // ══════════════════════════════════════════════════════════════════
  function eksporDataTagihanPDF() {
    var btn = document.getElementById('btn-ekspor-pdf-iuran');
    var origHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...';
    }

    showToast('Sedang membuat dokumen PDF tagihan iuran periode ' + _currentPeriode + '...', 'info');

    google.script.run
      .withSuccessHandler(function(res) {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = origHtml;
        }
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success && r.data) {
          // Download file PDF otomatis jika base64 tersedia
          if (r.data.base64) {
            var a = document.createElement('a');
            a.href = r.data.base64;
            a.download = r.data.filename || ('Tagihan_Iuran_' + _currentPeriode + '.pdf');
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }

          var iframe = document.getElementById('iframe-pdf-tagihan-iuran');
          if (iframe && r.data.html) {
            iframe.srcdoc = r.data.html;
            openModal('modal-pdf-tagihan-iuran');
          }

          showToast('Dokumen PDF tagihan iuran berhasil dibuat dan diunduh', 'success');
        } else {
          showToast(r.message || 'Gagal mengekspor PDF', 'error');
        }
      })
      .withFailureHandler(function(err) {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = origHtml;
        }
        showToast('Gagal mengekspor PDF: ' + (err.message || String(err)), 'error');
      })
      .exportTagihanIuranPDF(_currentPeriode);
  }

  function cetakIframeTagihanPDF() {
    var iframe = document.getElementById('iframe-pdf-tagihan-iuran');
    if (iframe && iframe.contentWindow) {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // FITUR BARU: CATAT TRANSAKSI IURAN TERPADU & PEMILIHAN KK
  // ══════════════════════════════════════════════════════════════════
  var _activeBayarSaldoTabungan = 0;
  var _activeBayarItem = null;

  function openModalCatatTransaksiIuran() {
    _activeBayarItem = null;
    _activeBayarSaldoTabungan = 0;
    _isEditBayar = false;

    document.getElementById('judul-modal-bayar').textContent = 'Catat Transaksi Pembayaran Iuran';
    document.getElementById('label-bayar-iuran-kk').textContent = 'Periode Aktif: ' + _currentPeriode;

    var secKK = document.getElementById('section-pilih-kk');
    if (secKK) secKK.classList.remove('hidden');

    document.getElementById('bayar-id-iuran').value = '';
    document.getElementById('bayar-id-kk').value = '';
    document.getElementById('bayar-display-nama-kk').value = '';

    // Reset saldo tabungan info
    document.getElementById('box-saldo-tabungan-kk').classList.add('hidden');
    document.getElementById('alert-saldo-kurang').classList.add('hidden');

    // Default tanggal hari ini
    var d = new Date();
    document.getElementById('bayar-tgl').value = d.toISOString().split('T')[0];
    document.getElementById('bayar-metode').value = 'Tunai';
    document.getElementById('bayar-keterangan').value = '';

    // Default pos 0
    document.getElementById('label-tarif-pos-rt').textContent = 'Tarif: Rp 0';
    document.getElementById('label-tarif-pos-sosial').textContent = 'Tarif: Rp 0';
    document.getElementById('label-tarif-pos-17an').textContent = 'Tarif: Rp 0';
    document.getElementById('label-tarif-pos-lain').textContent = 'Tarif: Rp 0';

    document.getElementById('bayar-pos-rt').value = 0;
    document.getElementById('bayar-pos-sosial').value = 0;
    document.getElementById('bayar-pos-17an').value = 0;
    document.getElementById('bayar-pos-lain').value = 0;

    hitungTotalModalBayar();
    openModal('modal-bayar-iuran');
  }

  function bukaModalPilihKK() {
    renderListCariKKModal(_allKKList);
    openModal('modal-cari-kk-iuran');
  }

  function renderListCariKKModal(list) {
    var c = document.getElementById('list-cari-kk-container');
    if (!c) return;

    if (!list || list.length === 0) {
      c.innerHTML = '<div class="py-8 text-center text-xs text-gray-400">Tidak ada data Kepala Keluarga yang cocok</div>';
      return;
    }

    var html = '';
    list.forEach(function(kk) {
      var id = kk.ID_KK || kk.No_KK || kk.id;
      var nama = kk.Nama_Kepala || kk.Nama_Warga || 'KK';
      var noRumah = kk.No_Rumah || '-';
      var noKK = kk.No_KK || '-';

      html += '<div class="flex items-center justify-between p-2.5 hover:bg-teal-50/60 rounded-xl transition cursor-pointer" onclick="pilihKKDanTutupModal(\'' + id + '\')">' +
        '<div>' +
          '<div class="font-bold text-xs text-gray-800 flex items-center gap-1.5">' +
            '<i class="fa-solid fa-user text-teal-600 text-[11px]"></i>' +
            '<span>' + esc(nama) + '</span>' +
          '</div>' +
          '<div class="text-[11px] text-gray-500 mt-0.5">' +
            'Rumah: <span class="font-semibold text-gray-700">' + esc(noRumah) + '</span> | No. KK: ' + esc(noKK) +
          '</div>' +
        '</div>' +
        '<button type="button" class="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold transition">' +
          'Pilih <i class="fa-solid fa-chevron-right text-[10px] ml-0.5"></i>' +
        '</button>' +
      '</div>';
    });
    c.innerHTML = html;
  }

  function filterListCariKKModal() {
    var q = (document.getElementById('input-cari-kk-modal').value || '').toLowerCase();
    var filtered = _allKKList.filter(function(kk) {
      var n = (kk.Nama_Kepala || kk.Nama_Warga || '').toLowerCase();
      var r = String(kk.No_Rumah || '').toLowerCase();
      var k = String(kk.No_KK || kk.ID_KK || '').toLowerCase();
      return n.indexOf(q) !== -1 || r.indexOf(q) !== -1 || k.indexOf(q) !== -1;
    });
    renderListCariKKModal(filtered);
  }

  function pilihKKDanTutupModal(idKK) {
    closeModal('modal-cari-kk-iuran');
    var found = _allKKList.find(function(x) { return (x.ID_KK === idKK || x.No_KK === idKK || x.id === idKK); });
    if (!found) return;

    document.getElementById('bayar-id-kk').value = idKK;
    document.getElementById('bayar-display-nama-kk').value = (found.Nama_Kepala || found.Nama_Warga) + ' (Rumah: ' + (found.No_Rumah || '-') + ')';

    // Cari baris tagihan KK di periode aktif
    var item = _iuranData.find(function(x) { return x.id_kk === idKK || x.nama_kk === (found.Nama_Kepala || found.Nama_Warga); });
    if (item) {
      _activeBayarItem = item;
      document.getElementById('bayar-id-iuran').value = item.id_iuran;
      document.getElementById('label-tarif-pos-rt').textContent = 'Tarif: Rp ' + Number(item.pos_rt || 0).toLocaleString('id-ID');
      document.getElementById('label-tarif-pos-sosial').textContent = 'Tarif: Rp ' + Number(item.pos_sosial || 0).toLocaleString('id-ID');
      document.getElementById('label-tarif-pos-17an').textContent = 'Tarif: Rp ' + Number(item.pos_17an || 0).toLocaleString('id-ID');
      document.getElementById('label-tarif-pos-lain').textContent = 'Tarif: Rp ' + Number(item.pos_lain || 0).toLocaleString('id-ID');

      if (item.total_dibayar > 0) {
        _isEditBayar = true;
        document.getElementById('judul-modal-bayar').textContent = 'Edit Pembayaran Iuran Warga';
        document.getElementById('bayar-pos-rt').value = item.bayar_rt || 0;
        document.getElementById('bayar-pos-sosial').value = item.bayar_sosial || 0;
        document.getElementById('bayar-pos-17an').value = item.bayar_17an || 0;
        document.getElementById('bayar-pos-lain').value = item.bayar_lain || 0;
        if (item.tgl_bayar) document.getElementById('bayar-tgl').value = formatInputDate(item.tgl_bayar);
        if (item.metode_bayar) document.getElementById('bayar-metode').value = item.metode_bayar;
        if (item.keterangan) document.getElementById('bayar-keterangan').value = item.keterangan;
      } else {
        _isEditBayar = false;
        document.getElementById('judul-modal-bayar').textContent = 'Catat Pembayaran Iuran Bulan Berjalan';
        document.getElementById('bayar-pos-rt').value = item.pos_rt || 0;
        document.getElementById('bayar-pos-sosial').value = item.pos_sosial || 0;
        document.getElementById('bayar-pos-17an').value = item.pos_17an || 0;
        document.getElementById('bayar-pos-lain').value = item.pos_lain || 0;
      }
    } else {
      _isEditBayar = false;
      document.getElementById('judul-modal-bayar').textContent = 'Catat Pembayaran Iuran Bulan Berjalan';
      _activeBayarItem = null;
      document.getElementById('bayar-id-iuran').value = '';
      var std = _tarifInfoBulan || { pos_rt: 25000, pos_sosial: 10000, pos_17an: 10000, pos_lain: 5000 };
      document.getElementById('label-tarif-pos-rt').textContent = 'Tarif: Rp ' + (std.pos_rt || 0).toLocaleString('id-ID');
      document.getElementById('label-tarif-pos-sosial').textContent = 'Tarif: Rp ' + (std.pos_sosial || 0).toLocaleString('id-ID');
      document.getElementById('label-tarif-pos-17an').textContent = 'Tarif: Rp ' + (std.pos_17an || 0).toLocaleString('id-ID');
      document.getElementById('label-tarif-pos-lain').textContent = 'Tarif: Rp ' + (std.pos_lain || 0).toLocaleString('id-ID');

      document.getElementById('bayar-pos-rt').value = std.pos_rt || 0;
      document.getElementById('bayar-pos-sosial').value = std.pos_sosial || 0;
      document.getElementById('bayar-pos-17an').value = std.pos_17an || 0;
      document.getElementById('bayar-pos-lain').value = std.pos_lain || 0;
    }

    muatSaldoTabunganWarga(idKK);
    hitungTotalModalBayar();
  }

  function muatSaldoTabunganWarga(idKK) {
    var box = document.getElementById('box-saldo-tabungan-kk');
    var lbl = document.getElementById('label-saldo-tabungan-kk');
    var badge = document.getElementById('badge-tabungan-status');

    google.script.run
      .withSuccessHandler(function(res) {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success && r.data) {
          _activeBayarSaldoTabungan = r.data.saldo || 0;
          if (box) box.classList.remove('hidden');
          if (lbl) lbl.textContent = 'Rp ' + _activeBayarSaldoTabungan.toLocaleString('id-ID');
          if (badge) {
            badge.textContent = r.data.has_rekening ? 'Tersedia' : 'Belum Ada Rekening';
            badge.className = r.data.has_rekening
              ? 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-teal-200/60 text-teal-800'
              : 'px-2 py-0.5 text-[10px] font-semibold rounded-full bg-amber-200 text-amber-800';
          }
        }
        onChangeMetodeBayar();
      })
      .withFailureHandler(function() {
        _activeBayarSaldoTabungan = 0;
        onChangeMetodeBayar();
      })
      .getSaldoTabunganWarga(idKK);
  }

  function openModalBayarIuran(idIuran, isEdit) {
    var roleStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) ? String(currentUser.role).toLowerCase().trim() : '';
    var jabStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.jabatan) ? String(currentUser.jabatan).toLowerCase().trim() : '';
    var canManage = (!currentUser || roleStr === 'super admin' || roleStr === 'admin' || roleStr === 'ketua rt' || roleStr === 'bendahara' || jabStr.indexOf('ketua') !== -1 || jabStr.indexOf('bendahara') !== -1);
    if (!canManage) {
      showToast('Akses ditolak: Hanya Super Admin, Ketua RT, dan Bendahara yang berwenang mencatat pembayaran iuran.', 'error');
      return;
    }

    _isEditBayar = Boolean(isEdit);
    var item = _iuranData.find(function(x) { return x.id_iuran === idIuran; });
    if (!item) return;
    _activeBayarItem = item;

    document.getElementById('judul-modal-bayar').textContent = isEdit ? 'Edit Pembayaran Iuran Warga' : 'Catat Pembayaran Iuran Bulan Berjalan';
    document.getElementById('label-bayar-iuran-kk').textContent = 'KK: ' + item.nama_kk + ' (Rumah: ' + (item.no_rumah || '-') + ') — Periode: ' + item.periode;

    var secKK = document.getElementById('section-pilih-kk');
    if (secKK) secKK.classList.add('hidden');

    document.getElementById('bayar-id-iuran').value = item.id_iuran;
    document.getElementById('bayar-id-kk').value = item.id_kk;
    document.getElementById('bayar-display-nama-kk').value = item.nama_kk;

    document.getElementById('label-tarif-pos-rt').textContent = 'Tarif: Rp ' + Number(item.pos_rt || 0).toLocaleString('id-ID');
    document.getElementById('label-tarif-pos-sosial').textContent = 'Tarif: Rp ' + Number(item.pos_sosial || 0).toLocaleString('id-ID');
    document.getElementById('label-tarif-pos-17an').textContent = 'Tarif: Rp ' + Number(item.pos_17an || 0).toLocaleString('id-ID');
    document.getElementById('label-tarif-pos-lain').textContent = 'Tarif: Rp ' + Number(item.pos_lain || 0).toLocaleString('id-ID');

    if (isEdit) {
      document.getElementById('bayar-pos-rt').value = item.bayar_rt || 0;
      document.getElementById('bayar-pos-sosial').value = item.bayar_sosial || 0;
      document.getElementById('bayar-pos-17an').value = item.bayar_17an || 0;
      document.getElementById('bayar-pos-lain').value = item.bayar_lain || 0;
    } else {
      document.getElementById('bayar-pos-rt').value = item.pos_rt || 0;
      document.getElementById('bayar-pos-sosial').value = item.pos_sosial || 0;
      document.getElementById('bayar-pos-17an').value = item.pos_17an || 0;
      document.getElementById('bayar-pos-lain').value = item.pos_lain || 0;
    }

    var d = new Date();
    document.getElementById('bayar-tgl').value = item.tgl_bayar ? formatInputDate(item.tgl_bayar) : d.toISOString().split('T')[0];
    document.getElementById('bayar-metode').value = item.metode_bayar || 'Tunai';
    document.getElementById('bayar-keterangan').value = item.keterangan || '';

    muatSaldoTabunganWarga(item.id_kk);
    hitungTotalModalBayar();
    openModal('modal-bayar-iuran');
  }

  function onChangeMetodeBayar() {
    var metode = document.getElementById('bayar-metode').value;
    var totalBayar = hitungTotalModalBayar();
    var alertKurang = document.getElementById('alert-saldo-kurang');
    var btnSubmit = document.getElementById('btn-submit-bayar-iuran');

    if (metode === 'Potong Saldo Tabungan') {
      if (_activeBayarSaldoTabungan < totalBayar) {
        if (alertKurang) alertKurang.classList.remove('hidden');
        if (btnSubmit) {
          btnSubmit.disabled = true;
          btnSubmit.classList.add('opacity-50', 'cursor-not-allowed');
        }
      } else {
        if (alertKurang) alertKurang.classList.add('hidden');
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
        }
      }
    } else {
      if (alertKurang) alertKurang.classList.add('hidden');
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
      }
    }
  }

  function isiSemuaLunasModalBayar() {
    if (_activeBayarItem) {
      document.getElementById('bayar-pos-rt').value = _activeBayarItem.pos_rt || 0;
      document.getElementById('bayar-pos-sosial').value = _activeBayarItem.pos_sosial || 0;
      document.getElementById('bayar-pos-17an').value = _activeBayarItem.pos_17an || 0;
      document.getElementById('bayar-pos-lain').value = _activeBayarItem.pos_lain || 0;
    } else if (_tarifInfoBulan) {
      document.getElementById('bayar-pos-rt').value = _tarifInfoBulan.pos_rt || 0;
      document.getElementById('bayar-pos-sosial').value = _tarifInfoBulan.pos_sosial || 0;
      document.getElementById('bayar-pos-17an').value = _tarifInfoBulan.pos_17an || 0;
      document.getElementById('bayar-pos-lain').value = _tarifInfoBulan.pos_lain || 0;
    }
    hitungTotalModalBayar();
  }

  function hitungTotalModalBayar() {
    var rt = Number(document.getElementById('bayar-pos-rt').value || 0);
    var sos = Number(document.getElementById('bayar-pos-sosial').value || 0);
    var p17 = Number(document.getElementById('bayar-pos-17an').value || 0);
    var lain = Number(document.getElementById('bayar-pos-lain').value || 0);
    var total = rt + sos + p17 + lain;
    document.getElementById('label-total-modal-bayar').textContent = 'Rp ' + total.toLocaleString('id-ID');

    var metode = document.getElementById('bayar-metode').value;
    var alertKurang = document.getElementById('alert-saldo-kurang');
    var btnSubmit = document.getElementById('btn-submit-bayar-iuran');
    if (metode === 'Potong Saldo Tabungan') {
      if (_activeBayarSaldoTabungan < total) {
        if (alertKurang) alertKurang.classList.remove('hidden');
        if (btnSubmit) {
          btnSubmit.disabled = true;
          btnSubmit.classList.add('opacity-50', 'cursor-not-allowed');
        }
      } else {
        if (alertKurang) alertKurang.classList.add('hidden');
        if (btnSubmit) {
          btnSubmit.disabled = false;
          btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
        }
      }
    } else {
      if (alertKurang) alertKurang.classList.add('hidden');
      if (btnSubmit) {
        btnSubmit.disabled = false;
        btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
      }
    }
    return total;
  }

  function submitBayarIuran(e) {
    if (e) e.preventDefault();

    var idIuran = document.getElementById('bayar-id-iuran').value;
    var idKK = document.getElementById('bayar-id-kk').value;
    if (!idIuran && !idKK) {
      showToast('Silakan pilih Kepala Keluarga terlebih dahulu', 'warning');
      return;
    }

    var elNamaKK = document.getElementById('bayar-display-nama-kk');
    var rawNamaKK = elNamaKK ? (elNamaKK.value !== undefined ? elNamaKK.value : elNamaKK.textContent) : '';

    var payload = {
      id_iuran: idIuran,
      id_kk: idKK,
      nama_kk: String(rawNamaKK || '').replace(/\s*\(Rumah:.*$/, '').trim(),
      periode: _currentPeriode,
      is_edit: Boolean(_isEditBayar),
      bayar_rt: Number(document.getElementById('bayar-pos-rt').value || 0),
      bayar_sosial: Number(document.getElementById('bayar-pos-sosial').value || 0),
      bayar_17an: Number(document.getElementById('bayar-pos-17an').value || 0),
      bayar_lain: Number(document.getElementById('bayar-pos-lain').value || 0),
      tgl_bayar: document.getElementById('bayar-tgl').value,
      metode_bayar: document.getElementById('bayar-metode').value,
      keterangan: document.getElementById('bayar-keterangan').value.trim()
    };

    var btn = document.getElementById('btn-submit-bayar-iuran');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Menyimpan...';

    google.script.run
      .withSuccessHandler(function(res) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-save mr-1"></i> Simpan Pembayaran';
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success) {
          showToast(r.message || 'Pembayaran iuran berhasil dicatat', 'success');
          closeModal('modal-bayar-iuran');
          loadIuranPeriode(_currentPeriode);
        } else {
          showToast(r.message, 'error');
        }
      })
      .withFailureHandler(function(err) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-save mr-1"></i> Simpan Pembayaran';
        showToast(err.message || String(err), 'error');
      })
      .bayarIuranWarga(payload);
  }

  function konfirmasiHapusPembayaran(idIuran, namaKK) {
    if (typeof handleActionWithApproval === 'function') {
      handleActionWithApproval({
        modul: 'iuran',
        tipeAksi: 'Hapus',
        idData: idIuran,
        judulData: 'Pembayaran Iuran a.n. ' + namaKK,
        onDirectExecute: function() {
          if (!confirm('Apakah Anda yakin ingin menghapus pembayaran iuran a.n. ' + namaKK + '?\n\nCatatan: Pembayaran akan di-reset ke 0. Jika sebelumnya menggunakan potong tabungan, saldo tabungan akan dikembalikan secara otomatis.')) {
            return;
          }
          google.script.run
            .withSuccessHandler(function(res) {
              var r = (typeof res === 'string') ? JSON.parse(res) : res;
              if (r.success) {
                showToast(r.message || 'Pembayaran berhasil dibatalkan', 'success');
                loadIuranPeriode(_currentPeriode);
              } else {
                showToast(r.message, 'error');
              }
            })
            .withFailureHandler(function(err) {
              showToast('Gagal membatalkan pembayaran: ' + (err.message || err), 'error');
            })
            .hapusPembayaranIuran(idIuran);
        }
      });
      return;
    }

    if (!confirm('Apakah Anda yakin ingin menghapus pembayaran iuran a.n. ' + namaKK + '?\n\nCatatan: Pembayaran akan di-reset ke 0. Jika sebelumnya menggunakan potong tabungan, saldo tabungan akan dikembalikan secara otomatis.')) {
      return;
    }

    google.script.run
      .withSuccessHandler(function(res) {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success) {
          showToast(r.message || 'Pembayaran berhasil dibatalkan', 'success');
          loadIuranPeriode(_currentPeriode);
        } else {
          showToast(r.message, 'error');
        }
      })
      .withFailureHandler(function(err) {
        showToast('Gagal membatalkan pembayaran: ' + (err.message || err), 'error');
      })
      .hapusPembayaranIuran(idIuran);
  }

  // ══════════════════════════════════════════════════════════════════
  // FITUR BARU: BATALKAN POSTING IURAN
  // ══════════════════════════════════════════════════════════════════
  function openModalBatalPosting() {
    var roleStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) ? String(currentUser.role).toLowerCase().trim() : '';
    var jabStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.jabatan) ? String(currentUser.jabatan).toLowerCase().trim() : '';
    var isSuperAdmin = (roleStr === 'super admin' || roleStr === 'superadmin' || roleStr === 'admin');
    var isKetuaRT = (roleStr === 'ketua rt' || roleStr === 'ketuart' || jabStr.indexOf('ketua') !== -1);
    var isBendahara = (roleStr === 'bendahara' || jabStr.indexOf('bendahara') !== -1);

    if (!isSuperAdmin && !isKetuaRT && !isBendahara) {
      showToast('Akses ditolak: Tombol batalkan posting hanya bisa diakses oleh Super Admin, Ketua RT, dan Bendahara dengan persetujuan Ketua RT.', 'error');
      return;
    }

    document.getElementById('label-batal-posting-periode').textContent = 'Periode ' + _currentPeriode;
    document.getElementById('input-pin-batal-posting').value = '';
    openModal('modal-batal-posting');
  }

  function eksekusiBatalPosting() {
    var pin = document.getElementById('input-pin-batal-posting').value;
    var btn = document.getElementById('btn-konfirmasi-batal-posting');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Membatalkan...';

    google.script.run
      .withSuccessHandler(function(res) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-rotate-left mr-1"></i> Ya, Batalkan Posting';
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success) {
          showToast(r.message || 'Posting iuran berhasil dibatalkan', 'success');
          closeModal('modal-batal-posting');
          loadIuranPeriode(_currentPeriode);
        } else {
          showToast(r.message, 'error');
        }
      })
      .withFailureHandler(function(err) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-rotate-left mr-1"></i> Ya, Batalkan Posting';
        showToast('Gagal membatalkan posting: ' + (err.message || err), 'error');
      })
      .batalPostingIuran(_currentPeriode, pin);
  }

  // ══════════════════════════════════════════════════════════════════
  // MODAL BAYAR TUNGGAKAN POS (SESUAI REQUEST USER)
  // - Hanya menampilkan tanggal bayar
  // - Pembayaran tunggakan periode apa
  // - Besar tunggakan yang HANYA menampilkan pos iuran yang tertunggak
  // - Default jumlah tertunggak pada periode tersebut
  // - Maksimal pembayaran sesuai dengan jumlah tertunggak
  // ══════════════════════════════════════════════════════════════════
  var _activeTunggakanItem = null;
  var _lastRiwayatList = [];

  function openModalBayarTunggakan(idIuran) {
    var roleStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) ? String(currentUser.role).toLowerCase().trim() : '';
    var jabStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.jabatan) ? String(currentUser.jabatan).toLowerCase().trim() : '';
    var canManage = (!currentUser || roleStr === 'super admin' || roleStr === 'admin' || roleStr === 'ketua rt' || roleStr === 'bendahara' || jabStr.indexOf('ketua') !== -1 || jabStr.indexOf('bendahara') !== -1);
    if (!canManage) {
      showToast('Akses ditolak: Tombol bayar tunggakan hanya bisa diakses oleh Super Admin, Ketua RT, dan Bendahara.', 'error');
      return;
    }

    var targetId = String(idIuran || '').trim();
    var item = null;

    // 1. Cari di _iuranData (data tabel utama periode berjalan)
    if (targetId && _iuranData && _iuranData.length > 0) {
      item = _iuranData.find(function(x) { 
        return (x.id_iuran && String(x.id_iuran).trim() === targetId) || 
               (x.ID_Iuran && String(x.ID_Iuran).trim() === targetId) ||
               (x.periode && String(x.periode).trim() === targetId) ||
               (x.id_kk && String(x.id_kk).trim() === targetId); 
      });
    }

    // 2. Cari di _lastRiwayatList (riwayat tagihan 12 bulan KK aktif)
    if (!item && _lastRiwayatList && _lastRiwayatList.length > 0) {
      var rItem = _lastRiwayatList.find(function(x) { 
        return (x.id_iuran && String(x.id_iuran).trim() === targetId) || 
               (x.ID_Iuran && String(x.ID_Iuran).trim() === targetId) ||
               (x.periode && String(x.periode).trim() === targetId); 
      });
      if (rItem) {
        var labelKK = document.getElementById('label-riwayat-kk') ? document.getElementById('label-riwayat-kk').textContent.replace('Kepala Keluarga: ', '').trim() : 'Warga';
        item = {
          id_iuran: rItem.id_iuran || rItem.ID_Iuran || '',
          id_kk: _currentRiwayatIdKK,
          nama_kk: labelKK,
          no_rumah: (_activeRiwayatData && _activeRiwayatData.no_rumah) || '',
          periode: rItem.periode,
          sisa_rt: Number(rItem.sisa_rt || 0),
          sisa_sosial: Number(rItem.sisa_sosial || 0),
          sisa_17an: Number(rItem.sisa_17an || 0),
          sisa_lain: Number(rItem.sisa_lain || 0),
          total_sisa: Number(rItem.sisa || 0)
        };
      }
    }

    // 3. Cari di _activeRiwayatData.daftar_tunggakan
    if (!item && _activeRiwayatData && _activeRiwayatData.daftar_tunggakan && _activeRiwayatData.daftar_tunggakan.length > 0) {
      var dtItem = _activeRiwayatData.daftar_tunggakan.find(function(x) {
        return (x.id_iuran && String(x.id_iuran).trim() === targetId) || 
               (x.ID_Iuran && String(x.ID_Iuran).trim() === targetId) ||
               (x.periode && String(x.periode).trim() === targetId);
      });
      if (dtItem) {
        item = {
          id_iuran: dtItem.id_iuran || dtItem.ID_Iuran || '',
          id_kk: _currentRiwayatIdKK,
          nama_kk: _activeRiwayatData.nama_kk || 'Warga',
          no_rumah: _activeRiwayatData.no_rumah || '',
          periode: dtItem.periode,
          sisa_rt: Number(dtItem.sisa_rt || 0),
          sisa_sosial: Number(dtItem.sisa_sosial || 0),
          sisa_17an: Number(dtItem.sisa_17an || 0),
          sisa_lain: Number(dtItem.sisa_lain || 0),
          total_sisa: Number(dtItem.sisa || 0)
        };
      }
    }

    // 4. Fallback jika masih belum ketemu namun ada tunggakan di _activeRiwayatData
    if (!item && _activeRiwayatData && _activeRiwayatData.daftar_tunggakan && _activeRiwayatData.daftar_tunggakan.length === 1) {
      var sole = _activeRiwayatData.daftar_tunggakan[0];
      item = {
        id_iuran: sole.id_iuran || sole.ID_Iuran || '',
        id_kk: _currentRiwayatIdKK,
        nama_kk: _activeRiwayatData.nama_kk || 'Warga',
        no_rumah: _activeRiwayatData.no_rumah || '',
        periode: sole.periode,
        sisa_rt: Number(sole.sisa_rt || 0),
        sisa_sosial: Number(sole.sisa_sosial || 0),
        sisa_17an: Number(sole.sisa_17an || 0),
        sisa_lain: Number(sole.sisa_lain || 0),
        total_sisa: Number(sole.sisa || 0)
      };
    }

    if (!item) {
      showToast('Data tagihan/tunggakan tidak ditemukan untuk: ' + (idIuran || 'pilihan ini'), 'warning');
      return;
    }
    _activeTunggakanItem = item;

    var elMode = document.getElementById('tunggakan-mode-semua');
    if (elMode) elMode.value = 'false';
    var elJudul = document.getElementById('judul-modal-bayar-tunggakan');
    if (elJudul) elJudul.innerHTML = '<i class="fa-solid fa-hand-holding-dollar text-teal-600"></i> Pembayaran Tunggakan Iuran (Per Bulan)';
    var elIdIuran = document.getElementById('tunggakan-id-iuran');
    if (elIdIuran) elIdIuran.value = item.id_iuran || '';
    var elLabelKK = document.getElementById('label-tunggakan-kk');
    if (elLabelKK) elLabelKK.textContent = 'KK: ' + (item.nama_kk || 'Warga') + ' (' + (item.no_rumah || '-') + ') — Periode: ' + (item.periode || '-');
    var elPeriode = document.getElementById('tunggakan-periode');
    if (elPeriode) elPeriode.value = item.periode || '';

    var d = new Date();
    var elTgl = document.getElementById('tunggakan-tgl-bayar');
    if (elTgl) elTgl.value = d.toISOString().split('T')[0];

    // HANYA TAMPILKAN POS YANG MASIH TERTUNGGAK (SISA > 0) PADA BULAN INI
    var container = document.getElementById('container-pos-tertunggak');
    if (container) {
      container.innerHTML = '';

      var posList = [
        { id: 'rt', label: 'Kas RT (Utama)', sisa: Number(item.sisa_rt || 0) },
        { id: 'sosial', label: 'Kas Sosial', sisa: Number(item.sisa_sosial || 0) },
        { id: '17an', label: 'Kas 17-an', sisa: Number(item.sisa_17an || 0) },
        { id: 'lain', label: 'Kas Lain-lain', sisa: Number(item.sisa_lain || 0) }
      ];

      var countPos = 0;
      posList.forEach(function(pos) {
        if (pos.sisa > 0) {
          countPos++;
          var row = document.createElement('div');
          row.className = 'flex items-center justify-between gap-3 bg-white p-2.5 rounded-lg border border-gray-200';
          row.innerHTML =
            '<div class="flex-1">' +
              '<span class="block text-xs font-bold text-gray-800">' + pos.label + '</span>' +
              '<span class="text-[10px] text-rose-600 font-semibold">Tertunggak: Rp ' + pos.sisa.toLocaleString('id-ID') + '</span>' +
            '</div>' +
            '<div class="w-36">' +
              '<input type="number" id="bayar-tunggakan-' + pos.id + '" min="0" max="' + pos.sisa + '" value="' + pos.sisa + '" ' +
                     'oninput="validasiMaksTunggakan(this, ' + pos.sisa + '); hitungTotalTunggakanInput();" ' +
                     'class="w-full text-xs font-bold text-teal-800 border border-gray-300 rounded-lg px-2.5 py-1.5 text-right focus:ring-2 focus:ring-teal-400">' +
            '</div>';
          container.appendChild(row);
        }
      });

      if (countPos === 0) {
        var defSisa = Number(item.total_sisa || item.sisa || 0);
        var row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-3 bg-white p-2.5 rounded-lg border border-gray-200';
        row.innerHTML =
          '<div class="flex-1">' +
            '<span class="block text-xs font-bold text-gray-800">Kas RT (Utama)</span>' +
            '<span class="text-[10px] text-rose-600 font-semibold">Tertunggak: Rp ' + defSisa.toLocaleString('id-ID') + '</span>' +
          '</div>' +
          '<div class="w-36">' +
            '<input type="number" id="bayar-tunggakan-rt" min="0" max="' + defSisa + '" value="' + defSisa + '" ' +
                   'oninput="validasiMaksTunggakan(this, ' + defSisa + '); hitungTotalTunggakanInput();" ' +
                   'class="w-full text-xs font-bold text-teal-800 border border-gray-300 rounded-lg px-2.5 py-1.5 text-right focus:ring-2 focus:ring-teal-400">' +
          '</div>';
        container.appendChild(row);
      }
    }

    hitungTotalTunggakanInput();
    openModal('modal-bayar-tunggakan');
  }

  function openModalBayarTunggakanPerBulan(idIuran) {
    openModalBayarTunggakan(idIuran);
  }

  function bukaModalBayarSeluruhTunggakan() {
    var roleStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) ? String(currentUser.role).toLowerCase().trim() : '';
    var jabStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.jabatan) ? String(currentUser.jabatan).toLowerCase().trim() : '';
    var canManage = (!currentUser || roleStr === 'super admin' || roleStr === 'admin' || roleStr === 'ketua rt' || roleStr === 'bendahara' || jabStr.indexOf('ketua') !== -1 || jabStr.indexOf('bendahara') !== -1);
    if (!canManage) {
      showToast('Akses ditolak: Hanya Super Admin, Ketua RT, dan Bendahara yang berwenang memproses pembayaran tunggakan.', 'error');
      return;
    }

    if (!_activeRiwayatData) return;
    var maxBln = _activeRiwayatData.max_bulan_berjalan || (new Date().getMonth() + 1);
    var list = (_activeRiwayatData.daftar_tunggakan || []).filter(function(t) {
      return t.bulan_index <= maxBln;
    });

    if (list.length === 0) {
      showToast('Tidak ada tunggakan sampai dengan bulan berjalan.', 'info');
      return;
    }

    var sumRT = 0, sumSosial = 0, sum17an = 0, sumLain = 0;
    var bulanNamaArr = [];
    list.forEach(function(t) {
      sumRT += (t.sisa_rt || 0);
      sumSosial += (t.sisa_sosial || 0);
      sum17an += (t.sisa_17an || 0);
      sumLain += (t.sisa_lain || 0);
      bulanNamaArr.push(t.bulan_nama);
    });

    document.getElementById('tunggakan-mode-semua').value = 'true';
    document.getElementById('tunggakan-id-iuran').value = '';
    document.getElementById('judul-modal-bayar-tunggakan').innerHTML = '<i class="fa-solid fa-hand-holding-dollar text-teal-600"></i> Bayar Seluruh Tunggakan s/d Bulan Berjalan';
    document.getElementById('label-tunggakan-kk').textContent = 'KK: ' + _activeRiwayatData.nama_kk + ' (' + (_activeRiwayatData.no_rumah || '-') + ') — ' + list.length + ' Bulan Tertunggak (' + bulanNamaArr.join(', ') + ')';
    document.getElementById('tunggakan-periode').value = 'Semua Tunggakan s/d Bulan ' + maxBln + '-' + _activeRiwayatData.tahun;

    var d = new Date();
    document.getElementById('tunggakan-tgl-bayar').value = d.toISOString().split('T')[0];

    var container = document.getElementById('container-pos-tertunggak');
    container.innerHTML = '';

    var posList = [
      { id: 'rt', label: 'Kas RT (Utama)', sisa: sumRT },
      { id: 'sosial', label: 'Kas Sosial', sisa: sumSosial },
      { id: '17an', label: 'Kas 17-an', sisa: sum17an },
      { id: 'lain', label: 'Kas Lain-lain', sisa: sumLain }
    ];

    posList.forEach(function(pos) {
      if (pos.sisa > 0) {
        var row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-3 bg-white p-2.5 rounded-lg border border-gray-200';
        row.innerHTML =
          '<div class="flex-1">' +
            '<span class="block text-xs font-bold text-gray-800">' + pos.label + '</span>' +
            '<span class="text-[10px] text-rose-600 font-semibold">Total Tertunggak: Rp ' + pos.sisa.toLocaleString('id-ID') + '</span>' +
          '</div>' +
          '<div class="w-36">' +
            '<input type="number" id="bayar-tunggakan-' + pos.id + '" min="0" max="' + pos.sisa + '" value="' + pos.sisa + '" ' +
                   'oninput="validasiMaksTunggakan(this, ' + pos.sisa + '); hitungTotalTunggakanInput();" ' +
                   'class="w-full text-xs font-bold text-teal-800 border border-gray-300 rounded-lg px-2.5 py-1.5 text-right focus:ring-2 focus:ring-teal-400">' +
          '</div>';
        container.appendChild(row);
      }
    });

    hitungTotalTunggakanInput();
    openModal('modal-bayar-tunggakan');
  }

  function validasiMaksTunggakan(inputEl, maxVal) {
    var val = Number(inputEl.value || 0);
    if (val > maxVal) {
      inputEl.value = maxVal;
      showToast('Maksimal pembayaran pos ini adalah Rp ' + maxVal.toLocaleString('id-ID'), 'warning');
    }
  }

  function hitungTotalTunggakanInput() {
    var total = 0;
    ['rt', 'sosial', '17an', 'lain'].forEach(function(pos) {
      var el = document.getElementById('bayar-tunggakan-' + pos);
      if (el) total += Number(el.value || 0);
    });
    document.getElementById('label-total-bayar-tunggakan').textContent = 'Rp ' + total.toLocaleString('id-ID');
  }

  function submitBayarTunggakan(e) {
    if (e) e.preventDefault();

    var elModeSemua = document.getElementById('tunggakan-mode-semua');
    var isModeSemua = elModeSemua ? (elModeSemua.value === 'true') : false;
    var elRT = document.getElementById('bayar-tunggakan-rt');
    var elSos = document.getElementById('bayar-tunggakan-sosial');
    var el17 = document.getElementById('bayar-tunggakan-17an');
    var elLain = document.getElementById('bayar-tunggakan-lain');

    var dataTunggakan = {
      id_kk: (_activeTunggakanItem && _activeTunggakanItem.id_kk) || _currentRiwayatIdKK,
      nama_kk: (_activeTunggakanItem && _activeTunggakanItem.nama_kk) || '',
      periode: document.getElementById('tunggakan-periode') ? document.getElementById('tunggakan-periode').value : '',
      bayar_rt: elRT ? Number(elRT.value || 0) : 0,
      bayar_sosial: elSos ? Number(elSos.value || 0) : 0,
      bayar_17an: el17 ? Number(el17.value || 0) : 0,
      bayar_lain: elLain ? Number(elLain.value || 0) : 0,
      tgl_bayar: document.getElementById('tunggakan-tgl-bayar').value,
      metode_bayar: document.getElementById('tunggakan-metode-bayar').value
    };

    var btn = document.getElementById('btn-submit-tunggakan');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Memproses Posting...';

    if (isModeSemua) {
      dataTunggakan.id_kk = _currentRiwayatIdKK;
      dataTunggakan.tahun = _activeRiwayatData ? _activeRiwayatData.tahun : new Date().getFullYear();
      google.script.run
        .withSuccessHandler(function(res) {
          btn.disabled = false;
          btn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Simpan & Posting ke Arus Kas';
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r.success) {
            showToast(r.message, 'success');
            closeModal('modal-bayar-tunggakan');
            loadRiwayatKK();
            loadIuranPeriode(_currentPeriode);
          } else {
            showToast(r.message, 'error');
          }
        })
        .withFailureHandler(function(err) {
          btn.disabled = false;
          btn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Simpan & Posting ke Arus Kas';
          showToast(err.message, 'error');
        })
        .bayarSeluruhTunggakanWarga(dataTunggakan);
    } else {
      var idIuran = document.getElementById('tunggakan-id-iuran').value;
      google.script.run
        .withSuccessHandler(function(res) {
          btn.disabled = false;
          btn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Simpan & Posting ke Arus Kas';
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r.success) {
            showToast(r.message, 'success');
            closeModal('modal-bayar-tunggakan');
            if (document.getElementById('modal-riwayat-iuran') && !document.getElementById('modal-riwayat-iuran').classList.contains('hidden') && document.getElementById('modal-riwayat-iuran').style.display !== 'none') {
              loadRiwayatKK();
            }
            loadIuranPeriode(_currentPeriode);
          } else {
            showToast(r.message, 'error');
          }
        })
        .withFailureHandler(function(err) {
          btn.disabled = false;
          btn.innerHTML = '<i class="fa-solid fa-check mr-1"></i> Simpan & Posting ke Arus Kas';
          showToast(err.message, 'error');
        })
        .bayarTunggakanPos(idIuran, dataTunggakan);
    }
  }

  // ══════════════════════════════════════════════════════════════════
  // MODAL POSTING KE ARUS KAS
  // ══════════════════════════════════════════════════════════════════
  function openModalPostingKas() {
    document.getElementById('label-posting-periode').textContent = 'Periode ' + _currentPeriode;

    // Hitung total bayar per pos di periode ini
    var sumRT = 0, sumSos = 0, sum17 = 0, sumLain = 0;
    _iuranData.forEach(function(item) {
      sumRT += Number(item.bayar_rt || 0);
      sumSos += Number(item.bayar_sosial || 0);
      sum17 += Number(item.bayar_17an || 0);
      sumLain += Number(item.bayar_lain || 0);
    });

    var sumTotal = sumRT + sumSos + sum17 + sumLain;

    document.getElementById('post-sum-rt').textContent = 'Rp ' + sumRT.toLocaleString('id-ID');
    document.getElementById('post-sum-sosial').textContent = 'Rp ' + sumSos.toLocaleString('id-ID');
    document.getElementById('post-sum-17an').textContent = 'Rp ' + sum17.toLocaleString('id-ID');
    document.getElementById('post-sum-lain').textContent = 'Rp ' + sumLain.toLocaleString('id-ID');
    document.getElementById('post-sum-total').textContent = 'Rp ' + sumTotal.toLocaleString('id-ID');

    openModal('modal-posting-kas');
  }

  function eksekusiPostingKas() {
    var btn = document.getElementById('btn-eksekusi-posting');
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Memposting ke Kas...';

    google.script.run
      .withSuccessHandler(function(res) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-check-double mr-1"></i> Ya, Posting & Kunci Periode';
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success) {
          showToast(r.message, 'success');
          closeModal('modal-posting-kas');
          loadIuranPeriode(_currentPeriode);
        } else {
          showToast(r.message, 'error');
        }
      })
      .withFailureHandler(function(err) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-check-double mr-1"></i> Ya, Posting & Kunci Periode';
        showToast(err.message, 'error');
      })
      .postingIuranKeKas(_currentPeriode);
  }

  // ══════════════════════════════════════════════════════════════════
  // MODAL RIWAYAT IURAN KK (TAB LOG TRANSAKSI & STATUS BULANAN)
  // ══════════════════════════════════════════════════════════════════
  var _activeRiwayatData = null;
  var _activeRiwayatTransaksiList = [];

  function switchRiwayatTab(tabName) {
    var tabTx = document.getElementById('tab-btn-log-transaksi');
    var tabRekap = document.getElementById('tab-btn-rekap-tagihan');
    var contentTx = document.getElementById('tab-content-transaksi');
    var contentRekap = document.getElementById('tab-content-tagihan');

    if (tabName === 'transaksi') {
      if (tabTx) {
        tabTx.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-600 text-white shadow-sm flex items-center gap-1.5 transition cursor-pointer';
      }
      if (tabRekap) {
        tabRekap.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-200 text-gray-700 hover:bg-gray-300 flex items-center gap-1.5 transition cursor-pointer';
      }
      if (contentTx) {
        contentTx.classList.remove('hidden');
        contentTx.style.display = 'block';
      }
      if (contentRekap) {
        contentRekap.classList.add('hidden');
        contentRekap.style.display = 'none';
      }
    } else {
      if (tabTx) {
        tabTx.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-200 text-gray-700 hover:bg-gray-300 flex items-center gap-1.5 transition cursor-pointer';
      }
      if (tabRekap) {
        tabRekap.className = 'px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-600 text-white shadow-sm flex items-center gap-1.5 transition cursor-pointer';
      }
      if (contentTx) {
        contentTx.classList.add('hidden');
        contentTx.style.display = 'none';
      }
      if (contentRekap) {
        contentRekap.classList.remove('hidden');
        contentRekap.style.display = 'block';
      }
    }
  }

  function resetFilterBulanRiwayatIuran() {
    var bAwalEl = document.getElementById('riwayat-filter-bulan-awal');
    var bAkhirEl = document.getElementById('riwayat-filter-bulan-akhir');
    if (bAwalEl) bAwalEl.value = '1';
    if (bAkhirEl) bAkhirEl.value = '12';
    loadRiwayatKK();
  }

  function resetFilterRiwayatIuran() {
    resetFilterBulanRiwayatIuran();
  }

  function bukaRiwayatIuranKK(idKK, namaKK) {
    _currentRiwayatIdKK = idKK;
    document.getElementById('label-riwayat-kk').textContent = 'Kepala Keluarga: ' + namaKK;

    // Siapkan dropdown tahun
    var selectThn = document.getElementById('riwayat-filter-tahun');
    if (selectThn) {
      selectThn.innerHTML = '';
      var curYear = new Date().getFullYear();
      for (var y = curYear; y >= curYear - 3; y--) {
        var opt = document.createElement('option');
        opt.value = y;
        opt.textContent = 'Tahun ' + y;
        selectThn.appendChild(opt);
      }
    }

    var now = new Date();
    var curMonth = now.getMonth() + 1;

    var bAwalEl = document.getElementById('riwayat-filter-bulan-awal');
    var bAkhirEl = document.getElementById('riwayat-filter-bulan-akhir');
    if (bAwalEl) bAwalEl.value = '1';
    if (bAkhirEl) bAkhirEl.value = '12';

    switchRiwayatTab('tagihan');
    openModal('modal-riwayat-iuran');
    loadRiwayatKK();
  }

  function loadRiwayatKK() {
    var tbodyTx = document.getElementById('tbody-log-transaksi-iuran');
    var tbodyTagihan = document.getElementById('tbody-riwayat-kk');
    var mobTx = document.getElementById('mobile-cards-log-transaksi');
    var mobTag = document.getElementById('mobile-cards-riwayat-kk');
    if (tbodyTx) tbodyTx.innerHTML = '<tr><td colspan="12" class="text-center py-6 text-gray-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memuat riwayat transaksi pembayaran...</td></tr>';
    if (tbodyTagihan) tbodyTagihan.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-gray-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memuat status tagihan...</td></tr>';
    if (mobTx) mobTx.innerHTML = '<div class="text-center py-6 text-gray-400 text-xs bg-gray-50 rounded-xl p-4"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memuat log transaksi...</div>';
    if (mobTag) mobTag.innerHTML = '<div class="text-center py-6 text-gray-400 text-xs bg-gray-50 rounded-xl p-4"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memuat status tagihan...</div>';

    var tahun = document.getElementById('riwayat-filter-tahun') ? document.getElementById('riwayat-filter-tahun').value : new Date().getFullYear();
    var bAwalEl = document.getElementById('riwayat-filter-bulan-awal');
    var bAkhirEl = document.getElementById('riwayat-filter-bulan-akhir');

    var filterPayload = {
      tahun: tahun,
      bulan_awal: bAwalEl ? bAwalEl.value : 1,
      bulan_akhir: bAkhirEl ? bAkhirEl.value : 12
    };

    var fetchTimer = setTimeout(function() {
      if (tbodyTagihan && tbodyTagihan.innerHTML.indexOf('fa-spinner') !== -1) {
        tbodyTagihan.innerHTML = '<tr><td colspan="8" class="text-center py-8 text-amber-600 font-semibold">Waktu tunggu server habis. Silakan klik tombol di bawah untuk mencoba kembali.<br><button onclick="loadRiwayatKK()" class="mt-3 px-4 py-1.5 bg-teal-600 text-white rounded-xl text-xs font-bold hover:bg-teal-700 transition cursor-pointer shadow-xs"><i class="fa-solid fa-rotate-right mr-1"></i> Muat Ulang Tagihan</button></td></tr>';
      }
    }, 15000);

    google.script.run
      .withSuccessHandler(function(res) {
        clearTimeout(fetchTimer);
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (!r.success) {
          if (tbodyTx) tbodyTx.innerHTML = '<tr><td colspan="12" class="text-center py-6 text-rose-500">' + esc(r.message) + '</td></tr>';
          if (tbodyTagihan) tbodyTagihan.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-rose-500">' + esc(r.message) + '</td></tr>';
          return;
        }

        _activeRiwayatData = r.data;
        _activeRiwayatTransaksiList = r.data.transaksi || [];
        _lastRiwayatList = r.data.riwayat || [];

        // Update header & footer stats
        var sisaThn = r.data.total_sisa_tahun || 0;
        var tagihanThn = r.data.total_tagihan_tahun || 0;
        var bayarThn = r.data.total_bayar_tahun || 0;

        var elSisaHeader = document.getElementById('riwayat-header-total-sisa');
        if (elSisaHeader) elSisaHeader.textContent = 'Rp ' + sisaThn.toLocaleString('id-ID');

        var elTagihanStat = document.getElementById('riwayat-stat-tagihan');
        if (elTagihanStat) elTagihanStat.textContent = 'Rp ' + tagihanThn.toLocaleString('id-ID');

        var elBayarStat = document.getElementById('riwayat-stat-bayar');
        if (elBayarStat) elBayarStat.textContent = 'Rp ' + bayarThn.toLocaleString('id-ID');

        var elSisaStat = document.getElementById('riwayat-stat-sisa');
        if (elSisaStat) elSisaStat.textContent = 'Rp ' + sisaThn.toLocaleString('id-ID');

        var elTagihanFooter = document.getElementById('riwayat-footer-total-tagihan');
        if (elTagihanFooter) elTagihanFooter.textContent = 'Rp ' + tagihanThn.toLocaleString('id-ID');

        var elBayarFooter = document.getElementById('riwayat-footer-total-bayar');
        if (elBayarFooter) elBayarFooter.textContent = 'Rp ' + bayarThn.toLocaleString('id-ID');

        var elSisaFooter = document.getElementById('riwayat-footer-total-sisa');
        if (elSisaFooter) elSisaFooter.textContent = 'Rp ' + sisaThn.toLocaleString('id-ID');

        renderLogTransaksiIuran(_activeRiwayatTransaksiList);
        renderRekapTagihanBulanan(_lastRiwayatList);
        renderDaftarTunggakanUI(r.data.daftar_tunggakan || []);
      })
      .withFailureHandler(function(err) {
        clearTimeout(fetchTimer);
        var msg = (err && err.message) ? err.message : String(err);
        if (tbodyTx) tbodyTx.innerHTML = '<tr><td colspan="12" class="text-center py-6 text-rose-500">' + esc(msg) + '</td></tr>';
        if (tbodyTagihan) tbodyTagihan.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-rose-500">' + esc(msg) + '</td></tr>';
        var mobTx = document.getElementById('mobile-cards-log-transaksi');
        if (mobTx) mobTx.innerHTML = '<div class="text-center py-6 text-rose-500 text-xs bg-rose-50 rounded-xl p-4">' + esc(msg) + '</div>';
        var mobTag = document.getElementById('mobile-cards-riwayat-kk');
        if (mobTag) mobTag.innerHTML = '<div class="text-center py-6 text-rose-500 text-xs bg-rose-50 rounded-xl p-4">' + esc(msg) + '</div>';
        var secT = document.getElementById('section-daftar-tunggakan');
        if (secT) secT.classList.add('hidden');
      })
      .getRiwayatIuranKK(_currentRiwayatIdKK, filterPayload);
  }

  function filterRiwayatTransaksiClient() {
    loadRiwayatKK();
  }

  function renderLogTransaksiIuran(list) {
    var tbody = document.getElementById('tbody-log-transaksi-iuran');
    var mobileContainer = document.getElementById('mobile-cards-log-transaksi');

    // SYARAT MUTLAK DARI USER:
    // Log transaksi pembayaran iuran HANYA muncul apabila transaksi iuran sudah diposting
    var postedList = (list || []).filter(function(tx) {
      var stPosting = String(tx.Status_Posting || tx.status_posting || '').trim();
      return stPosting === 'Diposting' || stPosting === 'Sudah Diposting';
    });

    var countBadge = document.getElementById('count-transaksi-badge');
    if (countBadge) countBadge.textContent = postedList.length;

    if (postedList.length === 0) {
      var emptyMsg = 'Belum ada transaksi pembayaran yang diposting.<br><span class="text-[11px] text-gray-400">Transaksi iuran akan tampil pada log ini setelah periode diposting ke arus kas atau disetor via pembayaran tunggakan.</span>';
      if (tbody) tbody.innerHTML = '<tr><td colspan="12" class="text-center py-8 text-gray-400"><i class="fa-solid fa-lock text-gray-300 text-lg mb-1 block"></i>' + emptyMsg + '</td></tr>';
      if (mobileContainer) mobileContainer.innerHTML = '<div class="text-center py-6 text-gray-400 text-xs bg-gray-50 rounded-xl p-4 border border-dashed border-gray-200"><i class="fa-solid fa-lock text-gray-300 text-2xl mb-1.5 block"></i>' + emptyMsg + '</div>';
      return;
    }

    var htmlDesktop = '';
    var htmlMobile = '';

    postedList.forEach(function(tx, idx) {
      var badgeStatus = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800"><i class="fa-solid fa-lock mr-0.5"></i> Diposting</span>';
      var btnAksi = '<span class="text-gray-400 text-[10px]" title="Terkunci (Sudah Diposting ke Arus Kas)"><i class="fa-solid fa-lock"></i></span>';

      var tgl = tx.Tanggal || tx.tanggal || '';
      var per = tx.Periode || tx.periode || '';
      var met = tx.Metode_Bayar || tx.metode_bayar || 'Tunai';
      var bayarRT = Number(tx.Bayar_RT || tx.bayar_rt || 0);
      var bayarSos = Number(tx.Bayar_Sosial || tx.bayar_sosial || 0);
      var bayar17 = Number(tx.Bayar_17an || tx.bayar_17an || 0);
      var bayarLain = Number(tx.Bayar_Lain || tx.bayar_lain || 0);
      var totBayar = Number(tx.Total_Bayar || tx.total_bayar || (bayarRT + bayarSos + bayar17 + bayarLain));
      var pet = tx.Petugas || tx.petugas || '-';

      htmlDesktop += '<tr class="hover:bg-gray-50/80 transition">' +
        '<td class="text-center py-2.5 px-2 text-gray-400">' + (idx + 1) + '</td>' +
        '<td class="py-2.5 px-3 font-medium text-gray-700 whitespace-nowrap">' + formatTglIndo(tgl) + '</td>' +
        '<td class="py-2.5 px-3 font-semibold text-gray-600">' + esc(per) + '</td>' +
        '<td class="py-2.5 px-3 text-gray-700 font-medium">' + esc(met) + '</td>' +
        '<td class="text-right py-2.5 px-3 text-gray-600">Rp ' + bayarRT.toLocaleString('id-ID') + '</td>' +
        '<td class="text-right py-2.5 px-3 text-gray-600">Rp ' + bayarSos.toLocaleString('id-ID') + '</td>' +
        '<td class="text-right py-2.5 px-3 text-gray-600">Rp ' + bayar17.toLocaleString('id-ID') + '</td>' +
        '<td class="text-right py-2.5 px-3 text-gray-600">Rp ' + bayarLain.toLocaleString('id-ID') + '</td>' +
        '<td class="text-right py-2.5 px-3 font-bold text-teal-700">Rp ' + totBayar.toLocaleString('id-ID') + '</td>' +
        '<td class="text-center py-2.5 px-3">' + badgeStatus + '</td>' +
        '<td class="py-2.5 px-3 text-gray-500 text-[11px]">' + esc(pet) + '</td>' +
        '<td class="text-center py-2.5 px-2">' + btnAksi + '</td>' +
      '</tr>';

      htmlMobile += '<div class="bg-white rounded-xl p-3.5 border border-gray-200 shadow-xs space-y-2.5">' +
        '<div class="flex items-center justify-between border-b border-gray-100 pb-2">' +
          '<div>' +
            '<span class="text-xs font-bold text-gray-800 flex items-center gap-1.5"><i class="fa-solid fa-calendar text-teal-600 text-[10px]"></i> Periode ' + esc(per) + '</span>' +
            '<span class="text-[10px] text-gray-400 block mt-0.5">' + formatTglIndo(tgl) + '</span>' +
          '</div>' +
          '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200"><i class="fa-solid fa-lock mr-0.5 text-[9px]"></i> Diposting</span>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-1.5 text-[11px] text-gray-700 bg-gray-50/80 p-2.5 rounded-lg border border-gray-100">' +
          '<div>Kas RT: <strong>Rp ' + bayarRT.toLocaleString('id-ID') + '</strong></div>' +
          '<div>Sosial: <strong>Rp ' + bayarSos.toLocaleString('id-ID') + '</strong></div>' +
          '<div>17-an: <strong>Rp ' + bayar17.toLocaleString('id-ID') + '</strong></div>' +
          '<div>Lain: <strong>Rp ' + bayarLain.toLocaleString('id-ID') + '</strong></div>' +
        '</div>' +
        '<div class="flex items-center justify-between pt-1 text-xs">' +
          '<span class="text-[11px] text-gray-500">Metode: <strong class="text-gray-700 font-semibold">' + esc(met) + '</strong></span>' +
          '<span class="font-extrabold text-teal-700 text-sm">Total: Rp ' + totBayar.toLocaleString('id-ID') + '</span>' +
        '</div>' +
        '<div class="text-[10px] text-gray-400 flex items-center justify-between pt-0.5">' +
          '<span>Petugas: ' + esc(pet) + '</span>' +
          '<span class="text-gray-400 text-[10px]"><i class="fa-solid fa-lock mr-0.5"></i> Terkunci</span>' +
        '</div>' +
      '</div>';
    });

    if (tbody) tbody.innerHTML = htmlDesktop;
    if (mobileContainer) mobileContainer.innerHTML = htmlMobile;
  }

  function renderRekapTagihanBulanan(list) {
    try {
      var tbody = document.getElementById('tbody-riwayat-kk');
      var mobileContainer = document.getElementById('mobile-cards-riwayat-kk');

      if (!list || list.length === 0) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="text-center py-8 text-gray-400">Tidak ada data tagihan.</td></tr>';
        if (mobileContainer) mobileContainer.innerHTML = '<div class="text-center py-6 text-gray-400 text-xs bg-gray-50 rounded-xl p-4 border border-dashed border-gray-200">Tidak ada data tagihan.</div>';
        return;
      }

      var fmtRp = function(val) {
        return Number(val || 0).toLocaleString('id-ID');
      };

      var htmlDesktop = '';
      var htmlMobile = '';

      var roleStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) ? String(currentUser.role).toLowerCase().trim() : '';
      var jabStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.jabatan) ? String(currentUser.jabatan).toLowerCase().trim() : '';
      var canManage = (!currentUser || roleStr === 'super admin' || roleStr === 'admin' || roleStr === 'ketua rt' || roleStr === 'bendahara' || jabStr.indexOf('ketua') !== -1 || jabStr.indexOf('bendahara') !== -1);

      list.forEach(function(item) {
        if (!item) return;
        var badge = '';
        var st = String(item.status || '');
        if (st === 'Lunas') {
          badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800"><i class="fa-solid fa-check text-[9px] mr-0.5"></i> Lunas</span>';
        } else if (st === 'Dispensasi') {
          badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800">Bebas</span>';
        } else if (st === 'Belum Bayar') {
          badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200"><i class="fa-solid fa-clock text-[9px] mr-0.5"></i> Belum Bayar</span>';
        } else if (st === 'Belum Ada Tagihan') {
          badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-500">-</span>';
        } else {
          badge = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800"><i class="fa-solid fa-triangle-exclamation text-[9px] mr-0.5"></i> Menunggak</span>';
        }

        var sisaVal = Number(item.sisa || 0);
        var sisaRT = Number(item.sisa_rt || 0);
        var sisaSosial = Number(item.sisa_sosial || 0);
        var sisa17an = Number(item.sisa_17an || 0);
        var sisaLain = Number(item.sisa_lain || 0);

        var rincianArr = [];
        if (sisaRT > 0) rincianArr.push('Kas RT: Rp ' + fmtRp(sisaRT));
        if (sisaSosial > 0) rincianArr.push('Sosial: Rp ' + fmtRp(sisaSosial));
        if (sisa17an > 0) rincianArr.push('17-an: Rp ' + fmtRp(sisa17an));
        if (sisaLain > 0) rincianArr.push('Lain: Rp ' + fmtRp(sisaLain));

        var rincianHtml = (rincianArr.length > 0)
          ? ('<div class="text-[10px] text-rose-700 font-semibold space-y-0.5 leading-tight">' + rincianArr.map(function(s) { return '<div>• ' + esc(s) + '</div>'; }).join('') + '</div>')
          : '<span class="text-gray-400 text-[10px]">-</span>';

        var btnBayarTunggakan = '';
        var btnBayarMob = '';
        if (canManage && sisaVal > 0) {
          var targetId = item.id_iuran || item.periode;
          btnBayarTunggakan = '<button type="button" onclick="openModalBayarTunggakanPerBulan(\'' + esc(targetId) + '\')" title="Bayar Tagihan Bulan ' + esc(item.bulan_nama) + ' Saja" class="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-bold shadow-xs transition flex items-center gap-1 cursor-pointer whitespace-nowrap"><i class="fa-solid fa-hand-holding-dollar"></i> Bayar</button>';
          btnBayarMob = '<button type="button" onclick="openModalBayarTunggakanPerBulan(\'' + esc(targetId) + '\')" class="btn btn-primary text-[10px] font-bold py-1.5 px-3 rounded-lg shadow-xs flex items-center gap-1 cursor-pointer"><i class="fa-solid fa-hand-holding-dollar"></i> Bayar Bulan Ini</button>';
        }

        htmlDesktop += '<tr class="hover:bg-gray-50/70 transition">' +
          '<td class="py-2.5 px-3 font-semibold text-gray-800">' + esc(item.bulan_nama) + '</td>' +
          '<td class="py-2.5 px-3 text-right font-medium text-gray-600">Rp ' + fmtRp(item.total_tarif) + '</td>' +
          '<td class="py-2.5 px-3 text-right font-bold text-teal-700">Rp ' + fmtRp(item.total_bayar) + '</td>' +
          '<td class="py-2.5 px-3 text-right font-bold ' + (sisaVal > 0 ? 'text-rose-600' : 'text-gray-400') + '">Rp ' + fmtRp(sisaVal) + '</td>' +
          '<td class="py-2.5 px-3">' + rincianHtml + '</td>' +
          '<td class="py-2.5 px-3 text-center">' + badge + '</td>' +
          '<td class="py-2.5 px-3 text-gray-500 text-[11px]">' + (item.tgl_bayar ? formatTglIndo(item.tgl_bayar) : '-') + '</td>' +
          '<td class="py-2.5 px-3 text-center">' + btnBayarTunggakan + '</td>' +
        '</tr>';

        var sisaBoxMob = '';
        if (sisaVal > 0) {
          sisaBoxMob = '<div class="p-2.5 rounded-xl bg-rose-50 border border-rose-100 text-xs space-y-1">' +
            '<div class="flex justify-between items-center text-rose-700 font-bold">' +
              '<span>Sisa Tunggakan:</span>' +
              '<span>Rp ' + fmtRp(sisaVal) + '</span>' +
            '</div>' +
            (rincianArr.length > 0 ? ('<div class="text-[10px] text-rose-600 font-medium space-y-0.5 mt-1 border-t border-rose-100 pt-1">' + rincianArr.map(function(s){ return '<div>• ' + esc(s) + '</div>'; }).join('') + '</div>') : '') +
          '</div>';
        }

        htmlMobile += '<div class="bg-white rounded-xl p-3.5 border ' + (sisaVal > 0 ? 'border-rose-200' : 'border-gray-200') + ' shadow-xs space-y-2">' +
          '<div class="flex items-center justify-between border-b border-gray-100 pb-1.5">' +
            '<span class="text-xs font-extrabold text-gray-800">' + esc(item.bulan_nama) + '</span>' +
            badge +
          '</div>' +
          '<div class="flex items-center justify-between text-xs text-gray-600">' +
            '<span>Tarif: <strong>Rp ' + fmtRp(item.total_tarif) + '</strong></span>' +
            '<span class="font-bold text-teal-700">Terbayar: Rp ' + fmtRp(item.total_bayar) + '</span>' +
          '</div>' +
          sisaBoxMob +
          '<div class="flex items-center justify-between text-[10px] text-gray-400 pt-1">' +
            '<span>Tgl Bayar: ' + (item.tgl_bayar ? formatTglIndo(item.tgl_bayar) : '-') + '</span>' +
            btnBayarMob +
          '</div>' +
        '</div>';
      });

      if (tbody) tbody.innerHTML = htmlDesktop;
      if (mobileContainer) mobileContainer.innerHTML = htmlMobile;
    } catch(errRender) {
      console.error('Error renderRekapTagihanBulanan:', errRender);
      var tb = document.getElementById('tbody-riwayat-kk');
      if (tb) tb.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-rose-500">Gagal merender status tagihan: ' + esc(errRender.message) + '</td></tr>';
      var mc = document.getElementById('mobile-cards-riwayat-kk');
      if (mc) mc.innerHTML = '<div class="text-center py-6 text-rose-500 text-xs bg-rose-50 rounded-xl p-4">Gagal merender status tagihan: ' + esc(errRender.message) + '</div>';
    }
  }

  function konfirmasiHapusTransaksiIuran(idTransaksi) {
    if (!confirm('Apakah Anda yakin ingin membatalkan/menghapus transaksi pembayaran ini? Saldo tabungan akan dikembalikan jika sebelumnya dibayar dengan potong tabungan.')) return;

    google.script.run
      .withSuccessHandler(function(res) {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success) {
          showToast(r.message || 'Transaksi berhasil dihapus', 'success');
          loadRiwayatKK();
          loadIuranPeriode(_currentPeriode);
        } else {
          showToast(r.message, 'error');
        }
      })
      .withFailureHandler(function(err) {
        showToast('Gagal menghapus transaksi: ' + (err && err.message ? err.message : err), 'error');
      })
      .hapusTransaksiIuran(idTransaksi);
  }

  function bayarTunggakanDariRiwayat(idIuran) {
    openModalBayarTunggakanPerBulan(idIuran);
  }

  function renderDaftarTunggakanUI(list) {
    var sec = document.getElementById('section-daftar-tunggakan');
    if (!sec) return;

    if (!list || list.length === 0) {
      sec.className = 'px-3 sm:px-6 py-2.5 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between text-xs text-emerald-800';
      sec.innerHTML =
        '<div class="flex items-center gap-2">' +
          '<i class="fa-solid fa-circle-check text-emerald-600 text-sm"></i>' +
          '<span><strong class="font-semibold">Tidak ada tunggakan iuran:</strong> Seluruh kewajiban iuran warga untuk periode ini telah diselesaikan (lunas atau bebas iuran).</span>' +
        '</div>';
      sec.classList.remove('hidden');
      return;
    }

    var maxBln = (_activeRiwayatData && _activeRiwayatData.max_bulan_berjalan) || (new Date().getMonth() + 1);
    var listSDCurMonth = list.filter(function(t) { return t.bulan_index <= maxBln; });
    var totalSDCurMonth = listSDCurMonth.reduce(function(acc, t) { return acc + (t.sisa || 0); }, 0);

    var roleStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.role) ? String(currentUser.role).toLowerCase().trim() : '';
    var jabStr = (typeof currentUser !== 'undefined' && currentUser && currentUser.jabatan) ? String(currentUser.jabatan).toLowerCase().trim() : '';
    var canManage = (!currentUser || roleStr === 'super admin' || roleStr === 'admin' || roleStr === 'ketua rt' || roleStr === 'bendahara' || jabStr.indexOf('ketua') !== -1 || jabStr.indexOf('bendahara') !== -1);

    var totalSemuaTunggakan = 0;
    var cardsHtml = '';
    list.forEach(function(t) {
      totalSemuaTunggakan += (t.sisa || 0);
      var posText = t.rincian_pos_text || (t.pos_tertunggak ? t.pos_tertunggak.join(', ') : '-');
      var targetId = t.id_iuran || t.periode;
      var btnBayarBulanIni = canManage ? (
        '<div>' +
          '<button type="button" onclick="openModalBayarTunggakanPerBulan(\'' + esc(targetId) + '\')" class="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap">' +
            '<i class="fa-solid fa-hand-holding-dollar text-xs"></i> Bayar Bulan Ini' +
          '</button>' +
        '</div>'
      ) : '';

      cardsHtml +=
        '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-white rounded-xl border border-rose-200 shadow-xs">' +
          '<div>' +
            '<div class="flex items-center gap-2 flex-wrap">' +
              '<span class="font-bold text-gray-800 text-xs"><i class="fa-solid fa-calendar-day text-teal-600 mr-1"></i>' + esc(t.bulan_nama) + ' (' + esc(t.periode) + ')</span>' +
              '<span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">Tunggakan: Rp ' + (t.sisa || 0).toLocaleString('id-ID') + '</span>' +
              (t.status_posting === 'Diposting' ? '<span class="text-[9px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200"><i class="fa-solid fa-lock text-[8px] mr-0.5"></i> Diposting</span>' : '<span class="text-[9px] text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">Belum Diposting</span>') +
            '</div>' +
            '<div class="text-[11px] text-rose-600 font-medium mt-1 flex items-center gap-1.5 flex-wrap">' +
              '<i class="fa-solid fa-triangle-exclamation text-[10px]"></i>' +
              '<span>Pos Tertunggak: <strong>' + esc(posText) + '</strong></span>' +
            '</div>' +
          '</div>' +
          btnBayarBulanIni +
        '</div>';
    });

    var btnBayarSemuaTunggakan = (canManage && totalSDCurMonth > 0) ? (
      '<button type="button" onclick="bukaModalBayarSeluruhTunggakan()" class="px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-sm transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap">' +
        '<i class="fa-solid fa-hand-holding-dollar text-xs"></i> Bayar Tunggakan (Seluruh s/d Bulan Berjalan)' +
      '</button>'
    ) : '';

    sec.className = 'px-3 sm:px-6 py-3 bg-rose-50/70 border-b border-rose-200 block';
    sec.innerHTML =
      '<div class="mb-2 flex items-center justify-between flex-wrap gap-2">' +
        '<div class="flex items-center gap-2 text-rose-800 font-bold text-xs">' +
          '<i class="fa-solid fa-circle-exclamation text-rose-600 text-sm"></i>' +
          '<span>Daftar Tunggakan Iuran Warga (' + listSDCurMonth.length + ' Bulan Tertunggak s/d Bulan Berjalan — Total: Rp ' + totalSDCurMonth.toLocaleString('id-ID') + ')</span>' +
        '</div>' +
        btnBayarSemuaTunggakan +
      '</div>' +
      '<div class="space-y-1.5 max-h-36 overflow-y-auto pr-1">' +
        cardsHtml +
      '</div>';
    sec.classList.remove('hidden');
  }

  // ══════════════════════════════════════════════════════════════════
  // FITUR: LAPORAN PEMBAYARAN IURAN POTONG TABUNGAN
  // ══════════════════════════════════════════════════════════════════
  function bukaModalLaporanPotongTabungan() {
    document.getElementById('label-periode-potong-tabungan').textContent = 'Periode ' + _currentPeriode;
    var tbody = document.getElementById('tbody-laporan-potong-tabungan');
    if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="text-center py-8 text-gray-400"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memuat data pembayaran potong tabungan...</td></tr>';

    openModal('modal-laporan-potong-tabungan');

    var fetchTimer = setTimeout(function() {
      if (tbody && tbody.innerHTML.indexOf('fa-spinner') !== -1) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center py-8 text-amber-600 font-semibold">Waktu tunggu server habis. Silakan tutup dan buka kembali.</td></tr>';
      }
    }, 15000);

    google.script.run
      .withSuccessHandler(function(res) {
        clearTimeout(fetchTimer);
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success) {
          renderModalLaporanPotongTabungan(r.data);
        } else {
          if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-rose-500">' + esc(r.message) + '</td></tr>';
        }
      })
      .withFailureHandler(function(err) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-rose-500">Gagal: ' + esc(err.message || err) + '</td></tr>';
      })
      .getLaporanPotongTabungan(_currentPeriode);
  }

  function renderModalLaporanPotongTabungan(data) {
    var list = data.daftar_kk || [];
    var rekap = data.rekap || { total_rt: 0, total_sosial: 0, total_17an: 0, total_lain: 0, grand_total: 0 };

    document.getElementById('stat-pt-total-kk').textContent = (data.total_kk_count || list.length) + ' KK';
    document.getElementById('stat-pt-total-rt').textContent = 'Rp ' + (rekap.total_rt || 0).toLocaleString('id-ID');
    document.getElementById('stat-pt-total-sosial').textContent = 'Rp ' + (rekap.total_sosial || 0).toLocaleString('id-ID');
    document.getElementById('stat-pt-total-17an').textContent = 'Rp ' + (rekap.total_17an || 0).toLocaleString('id-ID');
    document.getElementById('stat-pt-total-lain').textContent = 'Rp ' + (rekap.total_lain || 0).toLocaleString('id-ID');
    document.getElementById('stat-pt-grand-total').textContent = 'Rp ' + (rekap.grand_total || 0).toLocaleString('id-ID');

    var tbody = document.getElementById('tbody-laporan-potong-tabungan');
    if (!tbody) return;

    if (list.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center py-8 text-gray-400 italic">Belum ada warga yang membayar iuran melalui potong saldo tabungan pada periode ini.</td></tr>';
      return;
    }

    var html = '';
    list.forEach(function(item, idx) {
      html += '<tr class="hover:bg-gray-50/80 transition">' +
        '<td class="text-center py-2.5 px-3 text-gray-400">' + (idx + 1) + '</td>' +
        '<td class="py-2.5 px-3">' +
          '<div class="font-bold text-gray-800">' + esc(item.nama_kk) + '</div>' +
          '<div class="text-[10px] text-gray-400">Rumah: ' + esc(item.no_rumah || '-') + '</div>' +
        '</td>' +
        '<td class="text-center py-2.5 px-3 text-gray-600 whitespace-nowrap">' + (item.tgl_bayar ? formatTglIndo(item.tgl_bayar) : '-') + '</td>' +
        '<td class="text-right py-2.5 px-3 text-gray-700 font-medium">Rp ' + (item.bayar_rt || 0).toLocaleString('id-ID') + '</td>' +
        '<td class="text-right py-2.5 px-3 text-gray-700 font-medium">Rp ' + (item.bayar_sosial || 0).toLocaleString('id-ID') + '</td>' +
        '<td class="text-right py-2.5 px-3 text-gray-700 font-medium">Rp ' + (item.bayar_17an || 0).toLocaleString('id-ID') + '</td>' +
        '<td class="text-right py-2.5 px-3 text-gray-700 font-medium">Rp ' + (item.bayar_lain || 0).toLocaleString('id-ID') + '</td>' +
        '<td class="text-right py-2.5 px-3 font-bold text-teal-800 whitespace-nowrap">Rp ' + (item.total_dibayar || 0).toLocaleString('id-ID') + '</td>' +
      '</tr>';
    });

    tbody.innerHTML = html;
  }

  function eksporPDFLaporanPotongTabungan() {
    var btn = document.getElementById('btn-unduh-pdf-potong-tabungan');
    var origHtml = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Menyiapkan PDF...';
    }

    google.script.run
      .withSuccessHandler(function(res) {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = origHtml;
        }
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (!r.success) {
          showToast(r.message || 'Gagal membuat dokumen PDF', 'error');
          return;
        }

        if (r.data && r.data.html) {
          var printWin = window.open('', '_blank');
          if (printWin) {
            printWin.document.write(r.data.html);
            printWin.document.close();
            setTimeout(function() { printWin.print(); }, 500);
          } else {
            var a = document.createElement('a');
            a.href = r.data.base64;
            a.download = r.data.filename || ('Laporan_Potong_Tabungan_' + _currentPeriode + '.pdf');
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
          }
          showToast('Dokumen berita acara berhasil disiapkan untuk dicetak/disimpan', 'success');
        }
      })
      .withFailureHandler(function(err) {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = origHtml;
        }
        showToast('Gagal: ' + (err.message || err), 'error');
      })
      .exportLaporanPotongTabunganPDF(_currentPeriode);
  }

  // ══════════════════════════════════════════════════════════════════
  // HELPER FORMATTERS
  // ══════════════════════════════════════════════════════════════════
  function formatTglIndo(rawDate) {
    if (!rawDate) return '-';
    try {
      var d = new Date(rawDate);
      if (isNaN(d.getTime())) return String(rawDate);
      var bln = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agt','Sep','Okt','Nov','Des'];
      return d.getDate() + ' ' + bln[d.getMonth()] + ' ' + d.getFullYear();
    } catch(e) {
      return String(rawDate);
    }
  }

  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Bind global functions to window
  window.bukaRiwayatIuranKK = bukaRiwayatIuranKK;
  window.loadRiwayatKK = loadRiwayatKK;
  window.switchRiwayatTab = switchRiwayatTab;
  window.bayarTunggakanDariRiwayat = bayarTunggakanDariRiwayat;
  window.filterRiwayatTransaksiClient = filterRiwayatTransaksiClient;
  window.resetFilterRiwayatIuran = resetFilterRiwayatIuran;
  window.openModalBayarTunggakan = openModalBayarTunggakan;
  window.openModalBayarTunggakanPerBulan = openModalBayarTunggakanPerBulan;
  window.bukaModalBayarSeluruhTunggakan = bukaModalBayarSeluruhTunggakan;
  window.submitBayarTunggakan = submitBayarTunggakan;
  window.openModalBayarIuran = openModalBayarIuran;
  window.openModalAturTarif = openModalAturTarif;
  window.tambahBarisTarifKhusus = tambahBarisTarifKhusus;
  window.openModalCariKKTarif = openModalCariKKTarif;
  window.filterCariKKTarif = filterCariKKTarif;
  window.pilihKKUntukTarifKhusus = pilihKKUntukTarifKhusus;
  window.savePengaturanTarif = savePengaturanTarif;
  window.hitungTotalTarifModal = hitungTotalTarifModal;
  window.openModalPostingKas = openModalPostingKas;
  window.bukaModalLaporanPotongTabungan = bukaModalLaporanPotongTabungan;
  window.eksporPDFLaporanPotongTabungan = eksporPDFLaporanPotongTabungan;
  window.loadIuranPeriode = loadIuranPeriode;
  window.filterTabelIuran = filterTabelIuran;
  window.onChangeBulanTahunIuran = onChangeBulanTahunIuran;