var currentConfigLocal = {};

function initSettingsPage() {
  loadConfigToSettingsForm();
}

function hitungTotalTarifSettings() {
  var rt = parseInt(safeVal('cfg-iuran-pos-rt')) || 0;
  var sos = parseInt(safeVal('cfg-iuran-pos-sosial')) || 0;
  var agt = parseInt(safeVal('cfg-iuran-pos-17an')) || 0;
  var lain = parseInt(safeVal('cfg-iuran-pos-lain')) || 0;
  var total = rt + sos + agt + lain;
  safeVal('cfg-nominal-iuran', total);
  if (typeof formatRupiah === 'function') {
    safeText('cfg-lbl-total-iuran', formatRupiah(total));
  } else {
    safeText('cfg-lbl-total-iuran', 'Rp ' + total.toLocaleString('id-ID'));
  }
}

function loadConfigToSettingsForm() {
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        if (r.success) {
          currentConfigLocal = r.data || {};

          // Identitas
          safeVal('cfg-nama-rt', currentConfigLocal.nama_rt || 'RT 10');
          safeVal('cfg-nama-rw', currentConfigLocal.nama_rw || 'RW 06');
          safeVal('cfg-nama-kelurahan', currentConfigLocal.nama_kelurahan || 'Desa Kalinegoro');
          safeVal('cfg-nama-kecamatan', currentConfigLocal.nama_kecamatan || 'Kecamatan Mertoyudan');
          safeVal('cfg-nama-kota', currentConfigLocal.nama_kota || 'Kabupaten Magelang');
          safeVal('cfg-nama-provinsi', currentConfigLocal.nama_provinsi || 'Jawa Tengah');
          safeVal('cfg-kode-pos', currentConfigLocal.kode_pos || '56172');
          safeVal('cfg-alamat-sekretariat', currentConfigLocal.alamat_sekretariat || '');
          safeVal('cfg-periode-rt', currentConfigLocal.periode_rt || '2024-2026');

          // Branding & Tema
          safeVal('cfg-nama-aplikasi', currentConfigLocal.nama_aplikasi || 'Aplikasi Warga RT 10');
          safeVal('cfg-logo-url', currentConfigLocal.logo_url || '');
          var warna = currentConfigLocal.warna_tema || '#0d9488';
          safeVal('cfg-warna-tema', warna);
          safeText('lbl-warna-hex', warna);
          var styleVal = currentConfigLocal.tema_style || 'monitoring';
          if (styleVal === 'default') {
            var rDef = document.getElementById('theme-style-default');
            if (rDef) rDef.checked = true;
          } else {
            var rMon = document.getElementById('theme-style-monitoring');
            if (rMon) rMon.checked = true;
          }
          previewLogoRealtime();

          // Keuangan 4 Pos Kas
          safeVal('cfg-iuran-pos-rt', currentConfigLocal.iuran_pos_rt || currentConfigLocal.pos_iuran_utama || '25000');
          safeVal('cfg-iuran-pos-sosial', currentConfigLocal.iuran_pos_sosial || currentConfigLocal.pos_iuran_sosial || '10000');
          safeVal('cfg-iuran-pos-17an', currentConfigLocal.iuran_pos_17an || currentConfigLocal.pos_iuran_17an || '10000');
          safeVal('cfg-iuran-pos-lain', currentConfigLocal.iuran_pos_lain || currentConfigLocal.pos_iuran_lain || '5000');
          safeVal('cfg-nominal-tabungan-min', '0');
          hitungTotalTarifSettings();

          // Surat & Penandatangan Resmi
          safeVal('cfg-nama-ketua-rt', currentConfigLocal.nama_ketua_rt || 'Ketua RT');
          safeVal('cfg-jabatan-ttd', currentConfigLocal.jabatan_ketua_rt || currentConfigLocal.jabatan_ttd_surat || 'Ketua RT');
          safeVal('cfg-nama-sekretaris-rt', currentConfigLocal.nama_sekretaris_rt || currentConfigLocal.nama_sekretaris || 'Sekretaris RT');
          safeVal('cfg-jabatan-sekretaris-rt', currentConfigLocal.jabatan_sekretaris_rt || currentConfigLocal.jabatan_sekretaris || 'Sekretaris RT');
          safeVal('cfg-format-nomor-surat', currentConfigLocal.format_nomor_surat || '{NO}/RT{RT}/RW{RW}/{BLN}/{THN}');
          safeVal('cfg-stempel-url', currentConfigLocal.stempel_url || '');
        }
      } catch(e){}
    })
    .getAllConfig();
}

function previewLogoRealtime() {
  var url = safeVal('cfg-logo-url');
  var box = document.getElementById('preview-logo-box');
  if (!box) return;
  if (url && url.startsWith('http')) {
    box.innerHTML = '<img src="' + url + '" class="w-full h-full object-contain" onerror="this.parentElement.innerHTML=\'<i class=\\\'fa fa-image text-gray-400\\\'></i>\'">';
  } else {
    box.innerHTML = '<i class="fa fa-home text-2xl text-teal-700"></i>';
  }
}

function onColorPicked(hex) {
  safeText('lbl-warna-hex', hex);
  document.documentElement.style.setProperty('--color-primary', hex);
}

function onThemeStyleChanged(styleVal) {
  currentConfigLocal.tema_style = styleVal;
  if (styleVal === 'monitoring') {
    document.body.classList.add('theme-monitoring');
  } else {
    document.body.classList.remove('theme-monitoring');
  }
}

function setTemaColor(primary, dark, light) {
  safeVal('cfg-warna-tema', primary);
  safeText('lbl-warna-hex', primary);
  document.documentElement.style.setProperty('--color-primary', primary);
  document.documentElement.style.setProperty('--color-primary-dark', dark);
  document.documentElement.style.setProperty('--color-primary-light', light);
  currentConfigLocal.warna_tema = primary;
  currentConfigLocal.warna_tema_hover = dark;
  currentConfigLocal.warna_tema_light = light;
}

function simpanPengaturanTab(tabKey) {
  var btn = document.getElementById('btn-save-tab-' + tabKey);
  var origH = btn ? btn.innerHTML : '<i class="fa fa-save"></i> Simpan';
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Menyimpan...'; }

  var payload = {};
  var tabLabel = 'Pengaturan';

  if (tabKey === 'identitas') {
    tabLabel = 'Identitas RT';
    payload = {
      nama_rt: safeVal('cfg-nama-rt'),
      nama_rw: safeVal('cfg-nama-rw'),
      nama_kelurahan: safeVal('cfg-nama-kelurahan'),
      nama_kecamatan: safeVal('cfg-nama-kecamatan'),
      nama_kota: safeVal('cfg-nama-kota'),
      nama_provinsi: safeVal('cfg-nama-provinsi'),
      kode_pos: safeVal('cfg-kode-pos'),
      alamat_sekretariat: safeVal('cfg-alamat-sekretariat'),
      periode_rt: safeVal('cfg-periode-rt')
    };
  } else if (tabKey === 'branding') {
    tabLabel = 'Logo & Tema';
    var selectedStyle = 'monitoring';
    var rMonitoring = document.getElementById('theme-style-monitoring');
    if (rMonitoring && !rMonitoring.checked) selectedStyle = 'default';

    payload = {
      nama_aplikasi: safeVal('cfg-nama-aplikasi'),
      logo_url: safeVal('cfg-logo-url'),
      warna_tema: safeVal('cfg-warna-tema'),
      warna_tema_hover: currentConfigLocal.warna_tema_hover || '#0f766e',
      warna_tema_light: currentConfigLocal.warna_tema_light || '#ccfbf1',
      tema_style: selectedStyle
    };
  } else if (tabKey === 'keuangan') {
    tabLabel = 'Iuran & Keuangan';
    payload = {
      nominal_iuran: safeVal('cfg-nominal-iuran'),
      iuran_pos_rt: safeVal('cfg-iuran-pos-rt'),
      iuran_pos_sosial: safeVal('cfg-iuran-pos-sosial'),
      iuran_pos_17an: safeVal('cfg-iuran-pos-17an'),
      iuran_pos_lain: safeVal('cfg-iuran-pos-lain'),
      pos_iuran_utama: safeVal('cfg-iuran-pos-rt'),
      pos_iuran_sosial: safeVal('cfg-iuran-pos-sosial'),
      pos_iuran_17an: safeVal('cfg-iuran-pos-17an'),
      pos_iuran_lain: safeVal('cfg-iuran-pos-lain'),
      nominal_tabungan_min: '0'
    };
  } else if (tabKey === 'surat') {
    tabLabel = 'Format Surat & TTD';
    payload = {
      nama_ketua_rt: safeVal('cfg-nama-ketua-rt'),
      jabatan_ketua_rt: safeVal('cfg-jabatan-ttd'),
      jabatan_ttd_surat: safeVal('cfg-jabatan-ttd'),
      nama_sekretaris_rt: safeVal('cfg-nama-sekretaris-rt'),
      nama_sekretaris: safeVal('cfg-nama-sekretaris-rt'),
      jabatan_sekretaris_rt: safeVal('cfg-jabatan-sekretaris-rt'),
      jabatan_sekretaris: safeVal('cfg-jabatan-sekretaris-rt'),
      format_nomor_surat: safeVal('cfg-format-nomor-surat'),
      stempel_url: safeVal('cfg-stempel-url')
    };
  }

  var token = '';
  try { token = sessionStorage.getItem('rt_auth_token') || localStorage.getItem('rt_auth_token') || ''; } catch(e) {}

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = origH; }
      try {
        var r = JSON.parse(res);
        showToast(r.message || ('Pengaturan ' + tabLabel + ' berhasil disimpan'), r.success ? 'success' : 'error');
        if (r.success) {
          appConfig = Object.assign(appConfig || {}, payload);
          if (tabKey === 'branding' || tabKey === 'identitas') {
            setupUI();
            applyTheme();
          }
        }
      } catch(e) {
        showToast('Pengaturan ' + tabLabel + ' tersimpan.', 'success');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origH; }
      showToast('Gagal menyimpan ' + tabLabel + ': ' + (err.message || err), 'error');
    })
    .saveBulkConfig(payload, token);
}

function simpanSemuaPengaturan() {
  var btn = document.getElementById('btn-save-all-settings');
  if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Menyimpan...'; }

  var selectedStyle = 'monitoring';
  var rMonitoring = document.getElementById('theme-style-monitoring');
  if (rMonitoring && !rMonitoring.checked) selectedStyle = 'default';

  var payload = {
    nama_rt: safeVal('cfg-nama-rt'),
    nama_rw: safeVal('cfg-nama-rw'),
    nama_kelurahan: safeVal('cfg-nama-kelurahan'),
    nama_kecamatan: safeVal('cfg-nama-kecamatan'),
    nama_kota: safeVal('cfg-nama-kota'),
    nama_provinsi: safeVal('cfg-nama-provinsi'),
    kode_pos: safeVal('cfg-kode-pos'),
    alamat_sekretariat: safeVal('cfg-alamat-sekretariat'),
    periode_rt: safeVal('cfg-periode-rt'),
    nama_aplikasi: safeVal('cfg-nama-aplikasi'),
    logo_url: safeVal('cfg-logo-url'),
    warna_tema: safeVal('cfg-warna-tema'),
    warna_tema_hover: currentConfigLocal.warna_tema_hover || '#0f766e',
    warna_tema_light: currentConfigLocal.warna_tema_light || '#ccfbf1',
    tema_style: selectedStyle,
    nominal_iuran: safeVal('cfg-nominal-iuran'),
    iuran_pos_rt: safeVal('cfg-iuran-pos-rt'),
    iuran_pos_sosial: safeVal('cfg-iuran-pos-sosial'),
    iuran_pos_17an: safeVal('cfg-iuran-pos-17an'),
    iuran_pos_lain: safeVal('cfg-iuran-pos-lain'),
    pos_iuran_utama: safeVal('cfg-iuran-pos-rt'),
    pos_iuran_sosial: safeVal('cfg-iuran-pos-sosial'),
    pos_iuran_17an: safeVal('cfg-iuran-pos-17an'),
    pos_iuran_lain: safeVal('cfg-iuran-pos-lain'),
    nominal_tabungan_min: '0',
    nama_ketua_rt: safeVal('cfg-nama-ketua-rt'),
    jabatan_ketua_rt: safeVal('cfg-jabatan-ttd'),
    jabatan_ttd_surat: safeVal('cfg-jabatan-ttd'),
    nama_sekretaris_rt: safeVal('cfg-nama-sekretaris-rt'),
    nama_sekretaris: safeVal('cfg-nama-sekretaris-rt'),
    jabatan_sekretaris_rt: safeVal('cfg-jabatan-sekretaris-rt'),
    jabatan_sekretaris: safeVal('cfg-jabatan-sekretaris-rt'),
    format_nomor_surat: safeVal('cfg-format-nomor-surat'),
    stempel_url: safeVal('cfg-stempel-url')
  };

  var token = '';
  try { token = sessionStorage.getItem('rt_auth_token') || localStorage.getItem('rt_auth_token') || ''; } catch(e) {}

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Seluruh Pengaturan'; }
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          appConfig = Object.assign(appConfig || {}, payload);
          setupUI();
          applyTheme();
        }
      } catch(e){ showToast('Pengaturan tersimpan.', 'success'); }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa fa-save"></i> Simpan Seluruh Pengaturan'; }
      showToast(err.message, 'error');
    })
    .saveBulkConfig(payload, token);
}