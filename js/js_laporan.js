function initLaporanKasTahunFilter(availableYears, selectedYear) {
  var sel = document.getElementById('filter-lap-kas-tahun');
  if (!sel) return;
  var curYear = new Date().getFullYear();
  var currentVal = selectedYear || (sel.value ? parseInt(sel.value, 10) : curYear);

  var yearSet = {};
  yearSet[curYear] = true;
  yearSet[curYear - 1] = true;
  yearSet[curYear - 2] = true;
  yearSet[curYear + 1] = true;

  if (Array.isArray(availableYears)) {
    availableYears.forEach(function(y) {
      if (y && y > 2000 && y < 2100) yearSet[y] = true;
    });
  }

  var years = Object.keys(yearSet).map(function(y) { return parseInt(y, 10); }).sort(function(a, b) { return b - a; });

  sel.innerHTML = years.map(function(y) {
    var isSel = (y === currentVal);
    var label = y + (y === curYear ? ' (Tahun Berjalan)' : '');
    return '<option value="' + y + '"' + (isSel ? ' selected' : '') + '>' + label + '</option>';
  }).join('');
  sel.value = currentVal;
}

function initLaporanPage() {
  initLaporanKasTahunFilter([], new Date().getFullYear());
  loadLaporanKasUI();
  if (appConfig) {
    safeText('lap-bul-ttd-ketua', appConfig.nama_ketua_rt || 'Ketua RT');
    var rtStr = (appConfig.nama_rt || 'RT 01') + ' / ' + (appConfig.nama_rw || 'RW 01') + ' ' + (appConfig.nama_kelurahan || '');
    safeText('lap-bul-header-rt', 'LAPORAN BULANAN ' + rtStr.toUpperCase());
  }
  var inpThn = document.getElementById('input-lap-tahun');
  if (inpThn && !inpThn.value) {
    inpThn.value = new Date().getFullYear();
  }
}

// 1. Kas
function renderLaporanKasData(d, tahun) {
  var sub = d.subKas || {};
  safeText('lap-kas-val-utama', formatRp(sub.Utama || 0));
  safeText('lap-kas-val-sosial', formatRp(sub.Sosial || 0));
  safeText('lap-kas-val-17an', formatRp(sub['17an'] || 0));
  safeText('lap-kas-val-inventaris', formatRp(sub.Inventaris || 0));
  safeText('lap-kas-val-lain', formatRp(sub.Lain || 0));

  var saldoBersihTahun = (d.saldoTahun !== undefined) ? d.saldoTahun : (d.saldoAkhir || 0);
  safeText('lap-kas-saldo-akhir', 'Saldo Bersih: ' + formatRp(saldoBersihTahun));

  initLaporanKasTahunFilter(d.availableYears, d.tahun || tahun);

  var tb = document.getElementById('tbody-lap-kas-bulan');
  if (tb) {
    var rekap = d.rekapBulan || [];
    if (rekap.length === 0) {
      tb.innerHTML = '<tr><td colspan="5" class="text-center py-6 text-gray-400 text-xs">Belum ada transaksi kas pada tahun ' + tahun + '</td></tr>';
      return;
    }
    tb.innerHTML = rekap.map(function(item) {
      var surplus = item.pemasukan - item.pengeluaran;
      var surplusColor = surplus >= 0 ? 'text-emerald-700' : 'text-rose-600';
      return '<tr>' +
             '<td class="font-bold text-gray-800">' + item.bulan + '</td>' +
             '<td class="text-right text-emerald-700 font-medium">' + formatRp(item.pemasukan) + '</td>' +
             '<td class="text-right text-rose-600 font-medium">' + formatRp(item.pengeluaran) + '</td>' +
             '<td class="text-right font-bold ' + surplusColor + '">' + formatRp(surplus) + '</td>' +
             '<td class="text-right font-bold text-teal-800">' + formatRp(item.saldo) + '</td>' +
             '</tr>';
    }).join('');
  }
}

function loadLaporanKasUI() {
  var curYear = new Date().getFullYear();
  var sel = document.getElementById('filter-lap-kas-tahun');
  var tahun = sel && sel.value ? parseInt(sel.value, 10) : curYear;
  var cacheKey = 'RT_CACHE_LAP_KAS_' + tahun;

  var titleEl = document.getElementById('lap-kas-title-tahun');
  if (titleEl) {
    if (tahun === curYear) {
      titleEl.innerHTML = '<i class="fa fa-chart-line text-teal-600"></i><span>Arus Kas Per Bulan (Tahun Berjalan - ' + tahun + ')</span>';
    } else {
      titleEl.innerHTML = '<i class="fa fa-chart-line text-teal-600"></i><span>Arus Kas Per Bulan (Tahun ' + tahun + ')</span>';
    }
  }

  // SWR: Tampilkan data dari sessionStorage secara instan (0ms response)
  var hasCache = false;
  try {
    var raw = sessionStorage.getItem(cacheKey);
    if (raw) {
      var cached = JSON.parse(raw);
      if (cached && cached.subKas) {
        renderLaporanKasData(cached, tahun);
        hasCache = true;
      }
    }
  } catch(e) {}

  var tbody = document.getElementById('tbody-lap-kas-bulan');
  if (!hasCache && tbody) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-6 text-gray-400 text-xs"><i class="fa fa-spinner fa-spin mr-1"></i> Memuat data arus kas tahun ' + tahun + '...</td></tr>';
  }

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var d = r.data || {};
          try { sessionStorage.setItem(cacheKey, JSON.stringify(d)); } catch(e) {}
          renderLaporanKasData(d, tahun);
        } else {
          if (!hasCache && tbody) tbody.innerHTML = '<tr><td colspan="5" class="text-center py-6 text-red-500 text-xs">Gagal: ' + esc(r.message) + '</td></tr>';
        }
      } catch(e){
        console.error('Error render laporan kas:', e);
      }
    })
    .withFailureHandler(function(err) {
      if (!hasCache && tbody) tbody.innerHTML = '<tr><td colspan="5" class="text-center py-6 text-red-500 text-xs">Gagal memuat: ' + esc(err.message) + '</td></tr>';
    })
    .getLaporanKas({ tahun: tahun });
}

// 2. Iuran & Tunggakan
function loadLaporanIuranUI() {
  var tbody = document.getElementById('tbody-lap-tunggakan');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-gray-400 text-xs"><div class="spinner w-4 h-4 border-teal-600 inline-block mr-2"></div>Memuat data tunggakan warga...</td></tr>';
  }

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r && r.success) {
          var d = r.data || {};
          safeText('lap-iuran-kepatuhan', (d.pctKepatuhan || 0) + '%');
          safeText('lap-iuran-lunas-count', (d.totalLunas || 0) + ' KK');
          safeText('lap-iuran-nominal-terkumpul', formatRp(d.nominalTerkumpul || 0));
          safeText('lap-iuran-cicilan-count', (d.totalCicilan || 0) + ' KK');
          safeText('lap-iuran-menunggak-count', (d.tunggakan ? d.tunggakan.length : 0) + ' KK');

          var totalTunggakan = (d.tunggakan || []).reduce(function(s, t) { return s + (t.total_tunggakan || 0); }, 0);
          safeText('lap-iuran-total-tunggakan', 'Total: ' + formatRp(totalTunggakan));

          if (tbody) {
            if (!d.tunggakan || d.tunggakan.length === 0) {
              tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-emerald-600 text-xs font-semibold"><i class="fa fa-check-circle mr-1 text-base"></i>Hebat! Seluruh warga RT telah melunasi iuran. Tidak ada tunggakan.</td></tr>';
              return;
            }

            tbody.innerHTML = d.tunggakan.map(function(item, idx) {
              var periodePill = (item.daftar_periode || []).map(function(p) {
                var isCicil = (p.status === 'Cicilan');
                return '<span class="inline-block px-1.5 py-0.5 rounded text-[10px] mr-1 mb-1 ' + (isCicil ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800') + '">' +
                       p.periode + (isCicil ? ' (Cicil)' : '') + '</span>';
              }).join('');

              return '<tr>' +
                     '<td class="text-xs text-gray-400">' + (idx + 1) + '</td>' +
                     '<td class="font-mono text-xs font-medium">' + item.id_kk + '</td>' +
                     '<td class="font-bold text-gray-800">' + item.nama_warga + '</td>' +
                     '<td class="text-center font-bold text-rose-600">' + (item.jumlah_periode || 1) + ' Bulan</td>' +
                     '<td>' + periodePill + '</td>' +
                     '<td class="text-right font-bold text-rose-700">' + formatRp(item.total_tunggakan) + '</td>' +
                     '<td class="text-center">' +
                     '<button onclick="navigate(\'iuran\')" class="btn btn-sm btn-primary text-xs"><i class="fa fa-cash-register mr-1"></i> Bayar</button>' +
                     '</td>' +
                     '</tr>';
            }).join('');
          }
        } else {
          if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-red-500 text-xs font-medium">Gagal memuat data: ' + (r ? r.message : 'Unknown error') + '</td></tr>';
        }
      } catch(e){
        console.error('loadLaporanIuranUI error:', e);
        if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-red-500 text-xs">Gagal memproses data: ' + e.message + '</td></tr>';
      }
    })
    .withFailureHandler(function(err) {
      if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-red-500 text-xs">Koneksi server gagal: ' + err.message + '</td></tr>';
    })
    .getLaporanIuran();
}

// 3. Tabungan
function loadLaporanTabunganUI() {
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var d = r.data || {};
          safeText('lap-tab-total', formatRp(d.totalSaldo || 0));
          safeText('lap-tab-rata', formatRp(d.rataRata || 0));
          safeText('lap-tab-rekening', d.jumlahRekening || 0);

          var tbody = document.getElementById('tbody-lap-tabungan');
          if (tbody) {
            tbody.innerHTML = (d.daftarTabungan || []).map(function(item, idx) {
              return '<tr>' +
                     '<td class="font-bold text-center">' + (idx + 1) + '</td>' +
                     '<td class="font-semibold text-gray-800">' + item.NamaWarga + '</td>' +
                     '<td class="font-mono text-xs text-gray-500">' + item.ID_KK + '</td>' +
                     '<td class="text-right text-emerald-700 font-medium">' + formatRp(item.totalSetor) + '</td>' +
                     '<td class="text-right text-rose-600 font-medium">' + formatRp(item.totalTarik) + '</td>' +
                     '<td class="text-right font-bold text-teal-800">' + formatRp(item.saldo) + '</td>' +
                     '</tr>';
            }).join('');
          }
        }
      } catch(e){}
    })
    .getLaporanTabungan();
}

// 4. Warga
function loadLaporanWargaUI() {
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var d = r.data || {};
          safeText('lap-warga-total-kk', d.totalKK || 0);
          safeText('lap-warga-aktif-kk', d.totalKKAktif || 0);
          safeText('lap-warga-pindah-kk', d.totalKKPindah || 0);
          safeText('lap-warga-total-anggota', d.totalAnggota || 0);

          var boxPekerjaan = document.getElementById('box-distribusi-pekerjaan');
          if (boxPekerjaan) {
            var pek = d.distribusiPekerjaan || {};
            boxPekerjaan.innerHTML = Object.keys(pek).map(function(k) {
              return '<div class="flex items-center justify-between p-2 bg-gray-50 rounded-lg">' +
                     '<span class="text-gray-700 font-medium">' + k + '</span>' +
                     '<span class="badge badge-primary">' + pek[k] + ' orang</span>' +
                     '</div>';
            }).join('');
          }

          var boxStatus = document.getElementById('box-distribusi-status');
          if (boxStatus) {
            var st = d.distribusiStatus || {};
            boxStatus.innerHTML = Object.keys(st).map(function(k) {
              return '<div class="flex items-center justify-between p-2 bg-gray-50 rounded-lg">' +
                     '<span class="text-gray-700 font-medium">' + k + '</span>' +
                     '<span class="badge badge-green">' + st[k] + ' KK</span>' +
                     '</div>';
            }).join('');
          }
        }
      } catch(e){}
    })
    .getLaporanWarga();
}

// 5. Inventaris
function loadLaporanInventarisUI() {
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var d = r.data || {};
          safeText('lap-inv-total-jenis', (d.totalJenis || 0) + ' Barang');
          safeText('lap-inv-total-nilai', formatRp(d.totalNilai || 0));
          safeText('lap-inv-pinjam-aktif', (d.peminjamanAktif || 0) + ' Unit');
          safeText('lap-inv-pinjam-overdue', (d.peminjamanOverdue || 0) + ' Unit');

          var tbody = document.getElementById('tbody-lap-inventaris');
          if (tbody) {
            tbody.innerHTML = (d.daftarBarang || []).map(function(b) {
              var stok = Number(b.Jumlah || 0);
              var harga = Number(b.Harga_Beli || 0);
              return '<tr>' +
                     '<td class="font-mono text-xs">' + b.ID_Barang + '</td>' +
                     '<td class="font-bold text-gray-800">' + b.Nama_Barang + '</td>' +
                     '<td><span class="badge badge-gray">' + b.Kategori + '</span></td>' +
                     '<td class="font-bold">' + stok + ' ' + (b.Satuan || 'Unit') + '</td>' +
                     '<td><span class="badge ' + (b.Kondisi === 'Baik' ? 'badge-green' : 'badge-yellow') + '">' + (b.Kondisi || 'Baik') + '</span></td>' +
                     '<td class="text-right text-gray-600">' + formatRp(harga) + '</td>' +
                     '<td class="text-right font-bold text-teal-800">' + formatRp(stok * harga) + '</td>' +
                     '</tr>';
            }).join('');
          }
        }
      } catch(e){}
    })
    .getLaporanInventaris();
}

// 6. Bulanan
function loadLaporanBulananUI() {
  var bln = safeVal('select-lap-bulan') || 11;
  var thn = safeVal('input-lap-tahun') || 2026;

  var namaBulanList = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  safeText('lap-bul-periode-title', 'PERIODE BULAN ' + namaBulanList[bln - 1].toUpperCase() + ' ' + thn);

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          var d = r.data || {};
          safeText('lap-bul-iuran-terkumpul', formatRp(d.iuran ? d.iuran.total_terkumpul : 0));
          safeText('lap-bul-kas-masuk', formatRp(d.kas ? d.kas.pemasukan : 0));
          safeText('lap-bul-kas-keluar', formatRp(d.kas ? d.kas.pengeluaran : 0));

          var surplus = d.kas ? d.kas.surplus : 0;
          safeText('lap-bul-surplus', formatRp(surplus));

          safeText('lap-bul-stat-surat', (d.surat_diterbitkan || 0) + ' Surat');
          safeText('lap-bul-stat-pengumuman', (d.pengumuman_dibuat || 0) + ' Pengumuman');
          safeText('lap-bul-stat-rapat', (d.rapat_diadakan || 0) + ' Rapat');

          var tbody = document.getElementById('tbody-lap-bulanan-kas');
          if (tbody) {
            var trx = (d.kas && d.kas.transaksi) ? d.kas.transaksi : [];
            if (trx.length === 0) {
              tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-gray-400 text-xs">Tidak ada mutasi kas di bulan ini</td></tr>';
            } else {
              tbody.innerHTML = trx.map(function(t) {
                var isMasuk = (t.Jenis_Transaksi === 'Pemasukan');
                return '<tr>' +
                       '<td>' + formatTgl(t.Tanggal) + '</td>' +
                       '<td><span class="badge badge-primary">' + (t.Jenis_Kas || 'Utama') + '</span></td>' +
                       '<td><span class="badge ' + (isMasuk ? 'badge-green' : 'badge-red') + '">' + t.Jenis_Transaksi + '</span></td>' +
                       '<td><p class="font-medium text-gray-800">' + (t.Kategori || '') + '</p><p class="text-xs text-gray-500">' + (t.Deskripsi || '') + '</p></td>' +
                       '<td class="text-right font-bold ' + (isMasuk ? 'text-emerald-700' : 'text-rose-600') + '">' + formatRp(t.Jumlah) + '</td>' +
                       '</tr>';
              }).join('');
            }
          }
        }
      } catch(e){}
    })
    .getLaporanBulanan(bln, thn);
}