/* ============================================================
   _js.html — JavaScript Global Aplikasi RT (SPA Engine)
============================================================ */

// ─── Global State ────────────────────────────────────────────
let currentUser  = null;
let userAkses    = {};
let appConfig    = {};
let currentPage  = '';
let pageCache    = {};  // Cache HTML halaman
let confirmCallback = null;

// Bersihkan cache sessionStorage halaman versi lama agar browser user selalu memuat UI terbaru
const CURRENT_APP_STORAGE_VERSION = '_v21.0_fix_all_user_issues';
try {
  for (let kIdx = sessionStorage.length - 1; kIdx >= 0; kIdx--) {
    const kName = sessionStorage.key(kIdx);
    if (kName && kName.indexOf('RT_PAGE_') === 0 && kName.indexOf(CURRENT_APP_STORAGE_VERSION) === -1) {
      sessionStorage.removeItem(kName);
    }
  }
} catch(eStorageClean) {}

// ─── App Init ────────────────────────────────────────────────

let _appStarted = false;
let _initAppRunning = false;

/**
 * Menerapkan data sesi ke state aplikasi dan antarmuka
 */
function applySessionData(res) {
  let result = res;
  if (typeof res === 'string') {
    try {
      result = JSON.parse(res);
    } catch(e) {
      document.getElementById('app-loading').classList.add('hidden');
      document.getElementById('app-main').classList.remove('hidden');
      showError('Gagal memproses respon sesi dari server.');
      return false;
    }
  }

  if (!result || !result.success) {
    document.getElementById('app-loading').classList.add('hidden');
    document.getElementById('app-main').classList.remove('hidden');
    showError('Gagal memuat sesi: ' + (result ? result.message : 'Respon kosong'));
    return false;
  }

  const session = result.data || {};
  if (!session.loggedIn) {
    // User belum login atau tidak terdaftar
    document.getElementById('app-loading').classList.add('hidden');
    document.getElementById('page-access-denied').classList.remove('hidden');
    const emailEl = document.getElementById('user-email-info');
    if (emailEl) emailEl.textContent = 'Email Anda: ' + (session.email || 'tidak terdeteksi');
    return true;
  }

  // User valid — setup UI
  try {
    currentUser = session.user;
    userAkses   = session.akses || {};
    appConfig   = session.config || {};

    applyTheme();
    setupUI();

    // Banner Wajib Ubah Kata Sandi Default
    var bannerPwd = document.getElementById('banner-wajib-ubah-password');
    if (bannerPwd) {
      if (currentUser && currentUser.mustChangePassword && currentUser.role !== 'Super Admin') {
        bannerPwd.classList.remove('hidden');
        var defaultPwdCode = (currentUser.role === 'Ketua RT') ? 'Adminrt10*' : 'Wargart10!';
        safeText('text-banner-pwd-code', defaultPwdCode);
        if (currentUser.deadlineStr) safeText('text-banner-deadline', currentUser.deadlineStr);
        if (currentUser.daysRemaining !== undefined) safeText('text-banner-sisa-hari', currentUser.daysRemaining);
      } else {
        bannerPwd.classList.add('hidden');
      }
    }

    try {
      sessionStorage.setItem('rt_cached_session', JSON.stringify(result));
      localStorage.setItem('rt_cached_session', JSON.stringify(result));
    } catch(eSaveSession) {}
    navigate('dashboard');
  } catch(errSetup) {
    console.error('Error saat setup UI:', errSetup);
  } finally {
    document.getElementById('app-loading').classList.add('hidden');
    document.getElementById('app-main').classList.remove('hidden');
  }
  return true;
}

/**
 * Inisialisasi aplikasi — dipanggil saat DOM siap
 */
function initApp() {
  if (_initAppRunning) return;
  _initAppRunning = true;

  // Cek token sesi tersimpan di storage lokal (Login Multi-Identifier)
  var storedToken = '';
  try {
    storedToken = sessionStorage.getItem('rt_auth_token') || localStorage.getItem('rt_auth_token') || '';
  } catch(e) {}

  // Sesuai aturan: Halaman login tetap ditampilkan jika tidak ada token sesi
  if (!storedToken) {
    applySessionData({
      success: true,
      data: {
        loggedIn: false,
        email: ''
      }
    });
    return;
  }

  // SWR: Cek cache sesi lokal agar aplikasi terbuka INSTAN (0 detik!)
  var hasAppliedLocal = false;
  try {
    var rawCachedSession = sessionStorage.getItem('rt_cached_session') || localStorage.getItem('rt_cached_session');
    if (rawCachedSession) {
      var parsedSession = JSON.parse(rawCachedSession);
      if (parsedSession && parsedSession.success && parsedSession.data && parsedSession.data.loggedIn) {
        applySessionData(parsedSession);
        hasAppliedLocal = true;
      }
    }
  } catch(eCache) {}

  // FALLBACK Timeout jika server Apps Script sangat lambat atau cold start
  const safetyTimeout = setTimeout(function() {
    if (hasAppliedLocal) return; // Sudah tampil via cache, jangan tampilkan error!
    const loadingEl = document.getElementById('app-loading');
    if (loadingEl && !loadingEl.classList.contains('hidden')) {
      loadingEl.classList.add('hidden');
      const mainEl = document.getElementById('app-main');
      if (mainEl) mainEl.classList.remove('hidden');
      showError('Koneksi server membutuhkan waktu lebih lama. Silakan muat ulang halaman atau periksa izin akses.');
    }
  }, 45000); // 45 detik toleran cold start

  if (typeof google === 'undefined' || !google.script || !google.script.run) {
    clearTimeout(safetyTimeout);
    document.getElementById('app-loading').classList.add('hidden');
    document.getElementById('app-main').classList.remove('hidden');
    showError('Lingkungan Google Apps Script tidak terdeteksi.');
    return;
  }

  google.script.run
    .withSuccessHandler(function(res) {
      clearTimeout(safetyTimeout);
      applySessionData(res);
    })
    .withFailureHandler(function(err) {
      clearTimeout(safetyTimeout);
      document.getElementById('app-loading').classList.add('hidden');
      document.getElementById('app-main').classList.remove('hidden');
      showError('Gagal terhubung ke server: ' + (err && err.message ? err.message : err));
    })
    .getSessionInfo(storedToken || '');
}

/**
 * Terapkan warna tema dari config
 */
function applyTheme() {
  if (!appConfig) return;
  const root = document.documentElement;
  if (appConfig.warna_tema)       root.style.setProperty('--color-primary', appConfig.warna_tema);
  if (appConfig.warna_tema_hover) root.style.setProperty('--color-primary-dark', appConfig.warna_tema_hover);
  if (appConfig.warna_tema_light) root.style.setProperty('--color-primary-light', appConfig.warna_tema_light);

  // Terapkan gaya tata letak tema:
  // 'monitoring' (Gaya Tema Modern RT / Dark Navy) atau 'default' (Sesuai warna tema penuh)
  var layoutStyle = appConfig.tema_style || 'monitoring';
  if (layoutStyle === 'monitoring') {
    document.body.classList.add('theme-monitoring');
  } else {
    document.body.classList.remove('theme-monitoring');
  }
}

/**
 * Setup elemen UI dengan data user dan config
 */
function setupUI() {
  // Sidebar info
  safeText('sidebar-app-name', appConfig.nama_aplikasi || 'Aplikasi RT');
  safeText('sidebar-rt-info', (appConfig.nama_rt || 'RT') + ' / ' + (appConfig.nama_rw || 'RW') + ' — ' + (appConfig.nama_kelurahan || ''));
  safeText('sidebar-user-name', currentUser ? currentUser.nama : '');
  safeText('sidebar-user-role', currentUser ? currentUser.role : '');
  safeText('header-user-name', currentUser ? currentUser.nama : '');
  safeText('header-user-role', currentUser ? currentUser.role : '');

  // Live Date Header
  var elLiveDate = document.getElementById('header-live-date');
  if (elLiveDate) {
    try {
      var d = new Date();
      var blnList = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
      elLiveDate.textContent = d.getDate() + ' ' + blnList[d.getMonth()] + ' ' + d.getFullYear();
    } catch(e) {}
  }

  // Logo
  if (appConfig.logo_url) {
    const logoEl = document.getElementById('sidebar-logo');
    if (logoEl) logoEl.innerHTML = '<img src="' + appConfig.logo_url + '" class="w-full h-full object-cover" onerror="this.parentElement.innerHTML=\'<i class=\\"fa fa-home text-white text-lg\\"></i>\'">';
  }

  // Admin menu & seluruh navigasi dinamis berdasarkan hak akses
  if (typeof window.applyMenuAccessVisibility === 'function') {
    window.applyMenuAccessVisibility();
  }

  // Restore status sidebar collapsed pada PC/laptop (lebar layar >= 768px)
  try {
    if (window.innerWidth >= 768 && localStorage.getItem('rt_sidebar_collapsed') === '1') {
      document.body.classList.add('sidebar-collapsed');
      var sbEl = document.getElementById('sidebar');
      if (sbEl) sbEl.classList.add('collapsed');
      var mwEl = document.getElementById('main-wrapper');
      if (mwEl) mwEl.classList.add('sidebar-collapsed');
    }
  } catch(e) {}
}

// ─── SPA Router ──────────────────────────────────────────────

const PAGE_TITLES = {
  dashboard: 'Dashboard', warga: 'Data Warga', pengurus: 'Pengurus RT',
  inventaris: 'Inventaris', tabungan: 'Tabungan Warga', iuran: 'Iuran RT',
  arisan: 'Arisan', kas: 'Kas RT', pengumuman: 'Pengumuman',
  surat: 'Surat Keterangan', usulan: 'Usulan & Saran',
  notulen: 'Notulen Rapat', ronda: 'Jadwal Ronda', laporan: 'Laporan',
  users: 'Hak Akses User', log: 'Log Aktivitas', settings: 'Pengaturan Aplikasi',
  database: 'Database & Backup'
};

/**
 * Navigasi ke halaman tertentu (dengan auto-retry dan fallback tombol Coba Lagi)
 * @param {string} page - nama halaman
 * @param {boolean} [isRetry] - paksa muat ulang meskipun target sama
 */
function navigate(page, isRetry) {
  // Update nav item active state di sidebar desktop
  document.querySelectorAll('.nav-item').forEach(function(el) {
    el.classList.toggle('active', el.getAttribute('data-page') === page);
  });
  document.querySelectorAll('.bottom-nav-item').forEach(function(el) {
    el.classList.toggle('active', el.getAttribute('data-page') === page);
  });

  // Update title
  safeText('page-title', PAGE_TITLES[page] || page);

  // 1. Cek memory cache atau sessionStorage browser untuk load instan (0ms)
  const storageKey = 'RT_PAGE_' + page + CURRENT_APP_STORAGE_VERSION;
  if (isRetry) {
    delete pageCache[page];
    try { sessionStorage.removeItem(storageKey); } catch(e) {}
  }
  if (!isRetry) {
    if (pageCache[page]) {
      currentPage = page;
      renderPage(page, pageCache[page]);
      return;
    }
    try {
      const stored = sessionStorage.getItem(storageKey);
      if (stored && stored.indexOf('DEADLINE_EXCEEDED') === -1 && stored.indexOf('Gagal memuat halaman') === -1) {
        pageCache[page] = stored;
        currentPage = page;
        renderPage(page, stored);
        return;
      }
    } catch(eSession) {}
  }

  // Tampilkan indikator loading yang ramah
  const content = document.getElementById('main-content');
  if (content) {
    content.innerHTML = '<div class="flex flex-col items-center justify-center min-h-64 py-12">' +
      '<div class="spinner mb-3"></div>' +
      '<p class="text-xs text-gray-400">Memuat ' + (PAGE_TITLES[page] || page) + '...</p>' +
      '</div>';
  }

  let retryAttempts = 0;
  function fetchPageContent() {
    google.script.run
      .withSuccessHandler(function(res) {
        // A. Cek jika server mengembalikan paket chunked (untuk halaman besar > 40KB seperti Iuran, Inventaris, Arisan)
        if (res && typeof res === 'object' && res.chunked) {
          var totalChunks = res.totalChunks;
          var chunks = new Array(totalChunks);
          chunks[0] = res.firstChunk || '';

          if (totalChunks <= 1) {
            finalizeContent(chunks[0]);
            return;
          }

          var loadedCount = 1;
          var pLoading = document.querySelector('#main-content p');
          if (pLoading) {
            pLoading.textContent = 'Memuat modul ' + (PAGE_TITLES[page] || page) + ' (1/' + totalChunks + ')...';
          }

          // Unduh chunk sisa secara paralel
          var chunkPromises = [];
          for (var c = 1; c < totalChunks; c++) {
            (function(idx) {
              var p = new Promise(function(resolve, reject) {
                google.script.run
                  .withSuccessHandler(function(chunkStr) {
                    chunks[idx] = chunkStr || '';
                    loadedCount++;
                    var pEl = document.querySelector('#main-content p');
                    if (pEl) {
                      pEl.textContent = 'Memuat modul ' + (PAGE_TITLES[page] || page) + ' (' + loadedCount + '/' + totalChunks + ')...';
                    }
                    resolve();
                  })
                  .withFailureHandler(function(err) {
                    reject(err);
                  })
                  .getPageChunk('pg_' + page, idx);
              });
              chunkPromises.push(p);
            })(c);
          }

          Promise.all(chunkPromises).then(function() {
            var fullHtml = chunks.join('');
            finalizeContent(fullHtml);
          }).catch(function(err) {
            handleFetchError(err);
          });
          return;
        }

        // B. Respon standar berupa string tunggal (<= 40KB)
        var html = res;
        var hasError = html && (typeof html === 'string') && (html.indexOf('DEADLINE_EXCEEDED') !== -1 || html.indexOf('Gagal memuat halaman') !== -1);
        if (hasError) {
          handleFetchError(new Error('Server GAS memerlukan waktu sejenak (DEADLINE_EXCEEDED)'));
          return;
        }

        finalizeContent(html);
      })
      .withFailureHandler(function(err) {
        handleFetchError(err);
      })
      .getPageHtml('pg_' + page, isRetry || false);
  }

  function finalizeContent(html) {
    currentPage = page;
    pageCache[page] = html;
    try { sessionStorage.setItem(storageKey, html); } catch(e) {}
    renderPage(page, html);
  }

  function handleFetchError(err) {
    if (retryAttempts < 5) {
      retryAttempts++;
      var pLoading = document.querySelector('#main-content p');
      if (pLoading) pLoading.textContent = 'Menghubungkan ke server (' + retryAttempts + '/5)...';
      setTimeout(fetchPageContent, 1200 * retryAttempts);
      return;
    }
    currentPage = ''; // Reset agar menu bisa diklik ulang!
    delete pageCache[page];
    try { sessionStorage.removeItem(storageKey); } catch(e) {}
    if (content) {
      var errMsg = (err && err.message) ? err.message : String(err);
      content.innerHTML = '<div class="card text-center py-12 max-w-md mx-auto my-8">' +
        '<div class="text-4xl mb-3">⚠️</div>' +
        '<h4 class="font-bold text-gray-800 text-sm mb-1">Server Google Apps Script Sedang Sibuk</h4>' +
        '<p class="text-xs text-gray-500 mb-4 leading-relaxed">Penyimpanan server Apps Script memerlukan waktu sejenak (DEADLINE_EXCEEDED). Silakan klik tombol di bawah untuk memuat ulang.</p>' +
        '<button type="button" onclick="navigate(\'' + page + '\', true)" class="btn btn-primary text-xs px-4 py-2 mx-auto flex items-center justify-center gap-2 cursor-pointer shadow-sm">' +
        '<i class="fa fa-redo"></i> Coba Muat Ulang' +
        '</button>' +
        '</div>';
    }
  }

  fetchPageContent();
}
function renderPage(page, html) {
  const content = document.getElementById('main-content');
  if (!content) return;
  content.innerHTML = html;

  // Pastikan elemen halaman tampil (hapus kelas hidden jika ada)
  const pageEl = document.getElementById('page-' + page);
  if (pageEl) {
    pageEl.classList.remove('hidden');
  }

  // Tutup sidebar mobile setelah navigasi
  closeSidebarMobile();

  // Eksekusi semua script yang disematkan dalam HTML dinamis
  const scripts = content.querySelectorAll('script');
  scripts.forEach(function(oldScript) {
    const newScript = document.createElement('script');
    Array.from(oldScript.attributes).forEach(function(attr) {
      newScript.setAttribute(attr.name, attr.value);
    });
    newScript.appendChild(document.createTextNode(oldScript.innerHTML));
    oldScript.parentNode.replaceChild(newScript, oldScript);
  });

  // Jalankan fungsi inisialisasi halaman (jika ada)
  const initFnName = 'init' + page.charAt(0).toUpperCase() + page.slice(1) + 'Page';
  if (typeof window[initFnName] === 'function') {
    try { window[initFnName](); } catch(e) { console.error('Init page error:', e); }
  }
  if (typeof window.applyMenuAccessVisibility === 'function') {
    window.applyMenuAccessVisibility();
  }
  if (typeof window.enhanceMobileTables === 'function') {
    window.enhanceMobileTables();
  }
}

// ─── Access Control & Persetujuan (Client-side) ──────────────

/**
 * Cek apakah user aktif adalah Approver (Super Admin atau Ketua RT)
 * @returns {boolean}
 */
function isApprover() {
  if (!currentUser) return false;
  var r = String(currentUser.role || '').toLowerCase().trim();
  return r === 'super admin' || r === 'ketua rt';
}

/**
 * Cek apakah user punya akses ke modul + aksi (mengikuti matriks hak akses dinamis)
 */
function hasAccess(modul, aksi) {
  if (!currentUser) return false;
  var role = String(currentUser.role || '').toLowerCase().trim();
  // Pengaman: Super Admin selalu memiliki akses penuh ke Hak Akses User & Pengaturan
  if ((role === 'super admin' || role === 'superadmin') && (modul === 'users' || modul === 'pengaturan' || modul === 'settings')) {
    return true;
  }
  const aksesModul = userAkses[modul] || (modul === 'settings' ? userAkses['pengaturan'] : null) || (modul === 'pengaturan' ? userAkses['settings'] : null);
  if (!aksesModul) return false;
  if (Array.isArray(aksesModul)) return aksesModul.includes(aksi);
  if (typeof aksesModul === 'object') return Boolean(aksesModul[aksi]);
  return false;
}

/**
 * Auto-discovery seluruh menu & sub-menu dari DOM aplikasi (sidebar + sub-modul)
 * sehingga penambahan/pengurangan menu di index.html otomatis memperbarui checklist hak akses.
 */
window.discoverAppMenus = function() {
  var list = [];
  var seen = {};
  function addMenu(key, label, group, type) {
    if (!key || seen[key]) return;
    seen[key] = true;
    list.push({ key: key, label: label || key, group: group || 'Menu Utama', type: type || 'menu' });
  }

  // 1. Scan otomatis seluruh menu di sidebar (#sidebar [data-access])
  document.querySelectorAll('#sidebar [data-access]').forEach(function(el) {
    var key = el.getAttribute('data-access');
    var span = el.querySelector('span');
    var label = (span ? span.textContent : el.textContent || key).replace(/\s+/g, ' ').trim();
    var inAdmin = Boolean(el.closest('#admin-menu-section'));
    addMenu(key, label, inAdmin ? 'Administrasi & Sistem' : 'Menu Utama', 'menu');
  });

  // 2. Scan elemen sub-menu di DOM ([data-subaccess]) jika ada
  document.querySelectorAll('[data-subaccess]').forEach(function(el) {
    var key = el.getAttribute('data-subaccess');
    var label = (el.getAttribute('data-label') || el.textContent || key).replace(/\s+/g, ' ').trim();
    addMenu(key, label, 'Sub-Menu & Fitur', 'submenu');
  });

  // 3. Sub-menu inti bawaan yang tidak selalu terpasang di sidebar
  var coreSubMenus = [
    { key: 'anggota', label: 'Anggota Keluarga (Sub-menu Warga)', group: 'Sub-Menu & Fitur' },
    { key: 'pembelian', label: 'Pembelian Inventaris (Sub-menu Inventaris)', group: 'Sub-Menu & Fitur' },
    { key: 'peminjaman', label: 'Peminjaman Inventaris (Sub-menu Inventaris)', group: 'Sub-Menu & Fitur' },
    { key: 'persetujuan', label: 'Persetujuan Edit & Hapus (Sub-menu User)', group: 'Administrasi & Sistem' }
  ];
  coreSubMenus.forEach(function(sm) {
    addMenu(sm.key, sm.label, sm.group, 'submenu');
  });

  return list;
};

window.discoverAppModuleKeys = function() {
  return window.discoverAppMenus().map(function(m) { return m.key; });
};

/**
 * Terapkan visibilitas sidebar, drawer mobile, dan elemen ber-atribut data-access / data-subaccess
 */
window.applyMenuAccessVisibility = function() {
  var adminSection = document.getElementById('admin-menu-section');
  var hasAnyAdmin = hasAccess('users', 'view') || hasAccess('database', 'view') || hasAccess('log', 'view') || hasAccess('pengaturan', 'view');
  if (adminSection) {
    adminSection.classList.toggle('hidden', !hasAnyAdmin);
  }

  var drawerMap = [
    ['drawer-users-btn', 'users'],
    ['drawer-log-btn', 'log'],
    ['drawer-database-btn', 'database'],
    ['drawer-settings-btn', 'pengaturan']
  ];
  drawerMap.forEach(function(pair) {
    var btn = document.getElementById(pair[0]);
    if (btn) btn.classList.toggle('hidden', !hasAccess(pair[1], 'view'));
  });

  document.querySelectorAll('[data-access]').forEach(function(el) {
    var modul = el.getAttribute('data-access');
    el.classList.toggle('hidden', !hasAccess(modul, 'view'));
  });

  document.querySelectorAll('[data-subaccess]').forEach(function(el) {
    var modul = el.getAttribute('data-subaccess');
    el.classList.toggle('hidden', !hasAccess(modul, 'view'));
  });

  document.querySelectorAll('.bottom-nav-item[data-page]').forEach(function(el) {
    var pg = el.getAttribute('data-page');
    var mod = (pg === 'settings') ? 'pengaturan' : pg;
    el.classList.toggle('hidden', !hasAccess(mod, 'view'));
  });
};

/**
 * Cek apakah user saat ini adalah Super Admin atau Ketua RT
 */
window.isKetuaOrSuperAdmin = function() {
  if (typeof currentUser === 'undefined' || !currentUser) return false;
  var role = String(currentUser.role || '').toLowerCase().trim();
  var jab = String(currentUser.jabatan || '').toLowerCase().trim();
  if (role === 'super admin' || role === 'superadmin' || role === 'admin' || role === 'ketua rt' || role === 'ketuart') return true;
  if (jab.indexOf('ketua') !== -1) return true;
  return false;
};

/**
 * Cek apakah user berwenang menerbitkan dan mengelola surat resmi (Super Admin, Ketua RT, Sekretaris)
 */
window.isAuthorizedSuratIssuer = function() {
  if (typeof currentUser === 'undefined' || !currentUser) return false;
  var role = String(currentUser.role || '').toLowerCase().trim();
  var jab = String(currentUser.jabatan || '').toLowerCase().trim();
  return (role === 'super admin' || role === 'superadmin' || role === 'ketua rt' || role === 'sekretaris' ||
          jab.indexOf('ketua rt') !== -1 || jab.indexOf('sekretaris') !== -1);
};

/**
 * Role-Based Access Control (RBAC) Helper untuk Mengelola (Tambah, Edit, Hapus) Modul
 * Mengimplementasikan aturan resmi:
 * - Warga, Pengurus, Surat, Notulen: Super Admin, Ketua RT, Sekretaris.
 * - Inventaris: Super Admin, Ketua RT, Seksi Inventaris.
 * - Tabungan: Super Admin, Ketua RT, Seksi Tabungan.
 * - Iuran: Super Admin, Ketua RT, Bendahara.
 * - Arisan: Super Admin, Ketua RT, Seksi Arisan.
 * - Kas: Super Admin, Ketua RT, dan Seksi terkait (Utama/Lain: Bendahara, Sosial: Seksi Sosial, 17an: Seksi 17an, Inventaris: Seksi Inventaris).
 * - Pengumuman: Super Admin, Ketua RT, seluruh pengurus (Warga disembunyikan).
 * - Jadwal Ronda: Super Admin, Ketua RT, Seksi Keamanan, Sekretaris.
 * - Laporan & Usulan: Bisa diakses seluruh warga.
 */
window.canUserManageModule = function(module, subKas) {
  if (!currentUser) return false;
  var role = String(currentUser.role || '').toLowerCase().trim();
  var mod = String(module || '').toLowerCase().trim();
  var canonicalMod = (mod === 'ronda_jadwal' || mod === 'ronda_kelompok') ? 'ronda' : mod;

  // Jika userAkses tersedia untuk modul ini, hormati konfigurasi matriks hak akses
  if (userAkses && (userAkses[canonicalMod] || (canonicalMod === 'settings' && userAkses['pengaturan']))) {
    var canEditOrAdd = hasAccess(canonicalMod, 'add') || hasAccess(canonicalMod, 'edit');
    if (!canEditOrAdd) return false;

    // Untuk sub-kas tertentu, tetap jaga pemisahan tanggung jawab antar seksi bila peran adalah seksi khusus
    if (canonicalMod === 'kas' && subKas && role.indexOf('seksi ') === 0) {
      var sk = String(subKas).toLowerCase().trim();
      if (sk === 'sosial') return role === 'seksi sosial';
      if (sk === '17an') return role === 'seksi 17an';
      if (sk === 'inventaris') return role === 'seksi inventaris';
      return false;
    }
    return true;
  }

  if (role === 'super admin' || role === 'ketua rt') return true;

  switch (mod) {
    case 'warga':
    case 'anggota':
    case 'pengurus':
    case 'surat':
    case 'notulen':
      return role === 'sekretaris';

    case 'inventaris':
    case 'pembelian':
      return role === 'seksi inventaris';

    case 'tabungan':
      return role === 'seksi tabungan';

    case 'iuran':
      return role === 'bendahara';

    case 'arisan':
      return role === 'seksi arisan';

    case 'ronda':
    case 'ronda_jadwal':
    case 'ronda_kelompok':
      return role === 'seksi keamanan' || role === 'sekretaris';

    case 'pengumuman':
      return role !== 'warga';

    case 'kas':
      if (!subKas) {
        return role === 'bendahara' || role === 'seksi sosial' || role === 'seksi 17an' || role === 'seksi inventaris';
      }
      var sk = String(subKas).toLowerCase().trim();
      if (sk === 'sosial') return role === 'seksi sosial';
      if (sk === '17an') return role === 'seksi 17an';
      if (sk === 'inventaris') return role === 'seksi inventaris';
      return role === 'bendahara';

    case 'usulan':
    case 'laporan':
      return true;

    default:
      return false;
  }
};

/**
 * Perlindungan Privasi Data Warga:
 * - Super Admin, Ketua RT, dan Sekretaris dapat melihat seluruh No. KK dan NIK warga.
 * - Warga dan pengurus selain Ketua RT & Sekretaris HANYA dapat melihat No. KK dan NIK dirinya sendiri serta anggota keluarganya.
 * - Untuk warga lain, No. KK dan NIK disamarkan menjadi '******'.
 */
window.canViewFullIdentity = function(recordIdKK, recordNoKK, recordNIK) {
  if (!currentUser) return false;
  var role = String(currentUser.role || '').toLowerCase().trim();
  var jab = String(currentUser.jabatan || '').toLowerCase().trim();
  if (role === 'super admin' || role === 'superadmin' || role === 'ketua rt' || role === 'sekretaris' ||
      jab.indexOf('ketua rt') !== -1 || jab.indexOf('sekretaris') !== -1) {
    return true;
  }
  var myIdKK = currentUser.familyIdKK || currentUser.idKK || '';
  var myNoKK = currentUser.familyNoKK || currentUser.nomorKK || '';
  var myNIK = currentUser.nik || '';
  var familyNiks = currentUser.familyNiks || [];

  if (recordNIK) {
    var cleanRecNIK = String(recordNIK).replace(/\D/g, '');
    if (cleanRecNIK) {
      if (cleanRecNIK === String(myNIK).replace(/\D/g, '')) return true;
      if (familyNiks.some(function(n) { return String(n).replace(/\D/g, '') === cleanRecNIK; })) return true;
    }
  }

  if (recordIdKK && myIdKK && String(recordIdKK).trim().toUpperCase() === String(myIdKK).trim().toUpperCase()) return true;
  if (recordNoKK && myNoKK && String(recordNoKK).trim().replace(/\D/g, '') === String(myNoKK).trim().replace(/\D/g, '')) return true;

  return false;
};

window.maskIdentity = function(val, isAllowed) {
  if (isAllowed) return val || '-';
  if (!val || val === '-' || val === '') return '-';
  return '*****';
};

/**
 * Handler universal untuk aksi Edit & Hapus dengan mekanisme Persetujuan Ketua RT / Super Admin
 * @param {Object} options { modul, tipeAksi, idData, judulData, dataLama, dataBaru, onDirectExecute, onSubmitted }
 */
window.handleActionWithApproval = function(options) {
  if (isApprover()) {
    // Approver (Super Admin & Ketua RT): Langsung eksekusi tanpa perlu antrean persetujuan
    if (typeof options.onDirectExecute === 'function') {
      options.onDirectExecute();
    }
    return;
  }

  // Pengguna peran operasional: Wajib mengajukan ke antrean persetujuan
  var tipe = options.tipeAksi || 'Perubahan';
  var modul = options.modul || '';
  var judul = options.judulData || options.idData || 'Data Terkait';

  var modalId = 'modal-global-approval-request';
  var existingModal = document.getElementById(modalId);
  if (!existingModal) {
    var div = document.createElement('div');
    div.id = modalId;
    div.className = 'modal-overlay hidden';
    div.innerHTML = 
      '<div class="modal-box">' +
        '<div class="modal-header">' +
          '<div>' +
            '<h3 class="font-bold text-gray-800" id="gar-title">Permohonan Persetujuan ' + tipe + '</h3>' +
            '<p class="text-xs text-gray-400">Persetujuan Ketua RT / Super Admin diperlukan</p>' +
          '</div>' +
          '<button onclick="closeModal(\'' + modalId + '\')" class="text-gray-400 hover:text-gray-600"><i class="fa fa-times"></i></button>' +
        '</div>' +
        '<div class="modal-body space-y-3">' +
          '<div class="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 leading-relaxed">' +
            '<i class="fa fa-shield-alt text-amber-600 mr-1 text-sm"></i> Sesuai aturan sistem RT, setiap proses <b>' + tipe + '</b> data harus disetujui oleh <b>Ketua RT</b> atau <b>Super Admin</b>.' +
          '</div>' +
          '<div>' +
            '<label class="form-label font-bold text-gray-700">Data Terkait:</label>' +
            '<div class="p-2.5 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-800" id="gar-data-label">' + judul + '</div>' +
          '</div>' +
          '<div>' +
            '<label class="form-label font-bold text-gray-700">Alasan ' + tipe + ' Data <span class="required">*</span>:</label>' +
            '<textarea id="gar-alasan" rows="3" placeholder="Tuliskan alasan permohonan ' + tipe.toLowerCase() + ' secara jelas agar dapat ditinjau oleh Ketua RT..." class="form-input text-xs"></textarea>' +
          '</div>' +
        '</div>' +
        '<div class="modal-footer flex items-center justify-end gap-2">' +
          '<button onclick="closeModal(\'' + modalId + '\')" class="btn btn-secondary text-xs">Batal</button>' +
          '<button id="gar-btn-submit" class="btn btn-primary text-xs"><i class="fa fa-paper-plane mr-1"></i> Kirim Permohonan</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(div);
  } else {
    safeText('gar-title', 'Permohonan Persetujuan ' + tipe);
    safeText('gar-data-label', judul);
    safeVal('gar-alasan', '');
  }

  var btnSubmit = document.getElementById('gar-btn-submit');
  btnSubmit.disabled = false;
  btnSubmit.innerHTML = '<i class="fa fa-paper-plane mr-1"></i> Kirim Permohonan';

  btnSubmit.onclick = function() {
    var alasan = safeVal('gar-alasan').trim();
    if (!alasan) {
      showToast('Alasan permohonan ' + tipe.toLowerCase() + ' wajib diisi', 'warning');
      return;
    }
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '<i class="fa fa-spinner fa-spin mr-1"></i> Mengirim...';

    var payload = {
      modul: options.modul,
      tipeAksi: options.tipeAksi,
      idData: options.idData,
      judulData: options.judulData || options.idData,
      dataLama: options.dataLama || null,
      dataBaru: options.dataBaru || null,
      alasan: alasan
    };

    google.script.run
      .withSuccessHandler(function(res) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = '<i class="fa fa-paper-plane mr-1"></i> Kirim Permohonan';
        try {
          var r = JSON.parse(res);
          showToast(r.message, r.success ? 'success' : 'error');
          if (r.success) {
            closeModal(modalId);
            if (typeof options.onSubmitted === 'function') options.onSubmitted(r.data);
          }
        } catch(e) {}
      })
      .withFailureHandler(function(err) {
        btnSubmit.disabled = false;
        btnSubmit.innerHTML = '<i class="fa fa-paper-plane mr-1"></i> Kirim Permohonan';
        showToast('Gagal mengajukan persetujuan: ' + err.message, 'error');
      })
      .ajukanPersetujuan(payload);
  };

  openModal(modalId);
};

// ─── Sidebar & Navigation Toggles ────────────────────────────

function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const mainWrapper = document.getElementById('main-wrapper');
  if (!sidebar) return;

  // Threshold 768px: Memastikan laptop 1366x768 (dengan DPI 125%/150%) dan desktop windowed tetap berfungsi sebagai desktop
  const isDesktopOrLaptop = window.innerWidth >= 768;

  if (isDesktopOrLaptop) {
    const isCurrentlyCollapsed = document.body.classList.contains('sidebar-collapsed') || sidebar.classList.contains('collapsed');
    if (isCurrentlyCollapsed) {
      document.body.classList.remove('sidebar-collapsed');
      sidebar.classList.remove('collapsed');
      if (mainWrapper) mainWrapper.classList.remove('sidebar-collapsed');
    } else {
      document.body.classList.add('sidebar-collapsed');
      sidebar.classList.add('collapsed');
      if (mainWrapper) mainWrapper.classList.add('sidebar-collapsed');
    }
    try {
      localStorage.setItem('rt_sidebar_collapsed', document.body.classList.contains('sidebar-collapsed') ? '1' : '0');
    } catch(e) {}
  } else {
    // Mode mobile ponsel (< 768px): tampilkan sidebar overlay
    let overlay = document.getElementById('sidebar-overlay');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'sidebar-overlay';
      overlay.onclick = closeSidebarMobile;
      document.body.appendChild(overlay);
    }

    const isOpen = sidebar.classList.toggle('open');
    overlay.classList.toggle('show', isOpen);
  }
}
window.toggleSidebar = toggleSidebar;

function closeSidebarMobile() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  if (sidebar) sidebar.classList.remove('open');
  if (overlay) overlay.classList.remove('show');
}

function toggleMobileMenu() {
  const drawer = document.getElementById('mobile-drawer');
  const overlay = document.getElementById('mobile-drawer-overlay');
  if (!drawer) return;
  const isOpen = !drawer.classList.contains('translate-y-full');
  if (isOpen) {
    closeMobileMenu();
  } else {
    drawer.classList.remove('translate-y-full');
    if (overlay) overlay.classList.remove('hidden');
  }
}

function closeMobileMenu() {
  const drawer = document.getElementById('mobile-drawer');
  const overlay = document.getElementById('mobile-drawer-overlay');
  if (drawer) drawer.classList.add('translate-y-full');
  if (overlay) overlay.classList.add('hidden');
}

// ─── Toast Notifications ──────────────────────────────────────

/**
 * Tampilkan toast notifikasi
 * @param {string} message
 * @param {string} type - 'success'|'error'|'info'|'warning'
 * @param {number} duration - ms
 */
function showToast(message, type, duration) {
  type = type || 'info';
  duration = duration || 3500;
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
  const toast = document.createElement('div');
  toast.className = 'toast toast-' + type;
  toast.innerHTML = '<span style="font-size:16px">' + (icons[type]||'') + '</span><span class="flex-1">' + message + '</span>';

  container.appendChild(toast);

  setTimeout(function() {
    toast.style.animation = 'slideOut 0.3s ease forwards';
    setTimeout(function() { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 300);
  }, duration);
}

// ─── Modal Utilities ──────────────────────────────────────────

function openModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) {
    el.classList.remove('hidden');
    el.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }
}

function closeModal(modalId) {
  const el = document.getElementById(modalId);
  if (el) {
    el.classList.add('hidden');
    el.style.display = 'none';
    document.body.style.overflow = '';
  }
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(function(el) {
    el.classList.add('hidden');
    el.style.display = 'none';
  });
  document.body.style.overflow = '';
}

// ─── Confirm Dialog ───────────────────────────────────────────

function confirmDelete(message, callback, title) {
  confirmCallback = callback;
  safeText('confirm-message', message || 'Apakah Anda yakin ingin menghapus data ini?');
  safeText('confirm-title', title || 'Konfirmasi Hapus');
  const overlay = document.getElementById('confirm-overlay');
  if (overlay) overlay.classList.remove('hidden');
}

function confirmAction(message, callback, title, btnText, btnClass) {
  confirmCallback = callback;
  safeText('confirm-message', message);
  safeText('confirm-title', title || 'Konfirmasi');
  const btn = document.getElementById('confirm-btn');
  if (btn) {
    btn.textContent = btnText || 'Ya, Lanjutkan';
    btn.className = 'flex-1 py-2 rounded-xl font-medium text-white ' + (btnClass || 'bg-primary');
  }
  const overlay = document.getElementById('confirm-overlay');
  if (overlay) overlay.classList.remove('hidden');
}

function closeConfirm() {
  confirmCallback = null;
  const overlay = document.getElementById('confirm-overlay');
  if (overlay) overlay.classList.add('hidden');
}

document.addEventListener('click', function(e) {
  const btn = e.target ? (e.target.id === 'confirm-btn' ? e.target : e.target.closest('#confirm-btn')) : null;
  if (btn && confirmCallback) {
    const cb = confirmCallback;
    closeConfirm();
    if (typeof cb === 'function') {
      try { cb(); } catch(errCb) { console.error('confirmCallback error:', errCb); }
    }
  }
});

// ─── Format Utilities (Client-side) ──────────────────────────

function formatRp(amount) {
  if (!amount && amount !== 0) return 'Rp 0';
  const num = parseFloat(amount) || 0;
  return 'Rp ' + num.toLocaleString('id-ID');
}

function formatTgl(dateStr) {
  if (!dateStr) return '-';
  if (typeof dateStr === 'string' && dateStr.match(/^\d{2}\/\d{2}\/\d{4}/)) return dateStr.split(' ')[0];
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', { day:'2-digit', month:'2-digit', year:'numeric' });
  } catch(e) { return dateStr; }
}

function formatInputDate(val) {
  if (!val) return '';
  if (typeof val === 'string' && val.match(/^\d{4}-\d{2}-\d{2}$/)) return val;
  try {
    var d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  } catch(e) { return String(val); }
}

function formatTglIndo(dateStr) {
  if (!dateStr) return '-';
  const months = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  try {
    let d;
    if (typeof dateStr === 'string' && dateStr.includes('/')) {
      const parts = dateStr.split('/');
      d = new Date(parts[2], parts[1]-1, parts[0]);
    } else {
      d = new Date(dateStr);
    }
    return d.getDate() + ' ' + months[d.getMonth()] + ' ' + d.getFullYear();
  } catch(e) { return dateStr; }
}

/**
 * Format Periode Kepengurusan / Bulan Tahun
 * Mengubah berbagai format tanggal/periode menjadi tampilan Bulan Tahun (misal: "Januari 2024" atau "2024")
 */
function formatBulanTahun(val) {
  if (!val && val !== 0) return '-';
  var str = String(val).trim();
  if (!str) return '-';

  // Jika hanya tahun 4 digit (misal: "2024")
  if (/^\d{4}$/.test(str)) return str;

  var namaBulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

  // Jika format MM/YYYY atau MM-YYYY (misal: "01/2024" atau "11-2026")
  var mMy = str.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (mMy) {
    var b = parseInt(mMy[1], 10);
    if (b >= 1 && b <= 12) {
      return namaBulan[b - 1] + ' ' + mMy[2];
    }
  }

  // Jika format DD/MM/YYYY (misal: "01/01/2024")
  var dMy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dMy) {
    var b2 = parseInt(dMy[2], 10);
    if (b2 >= 1 && b2 <= 12) {
      return namaBulan[b2 - 1] + ' ' + dMy[3];
    }
  }

  // Jika format ISO YYYY-MM-DD atau YYYY-MM
  var yMd = str.match(/^(\d{4})[\/\-](\d{1,2})(?:[\/\-](\d{1,2}))?/);
  if (yMd) {
    var b3 = parseInt(yMd[2], 10);
    if (b3 >= 1 && b3 <= 12) {
      return namaBulan[b3 - 1] + ' ' + yMd[1];
    }
  }

  // Coba parse dengan objek Date
  try {
    var d = new Date(str);
    if (!isNaN(d.getTime())) {
      return namaBulan[d.getMonth()] + ' ' + d.getFullYear();
    }
  } catch(e) {}

  return str;
}

function cetakIframePDF(iframeId) {
  var iframe = document.getElementById(iframeId);
  if (!iframe) return;
  try {
    iframe.contentWindow.focus();
    iframe.contentWindow.print();
  } catch(e) {
    window.print();
  }
}

/**
 * Fasilitas Sinkronisasi Data Aplikasi (Sync)
 */
function syncData() {
  showToast('Menyinkronkan data aplikasi...', 'info');
  pageCache = {};
  try {
    for (var k = sessionStorage.length - 1; k >= 0; k--) {
      var keyName = sessionStorage.key(k);
      if (keyName && keyName.indexOf('RT_PAGE_') === 0) {
        sessionStorage.removeItem(keyName);
      }
    }
  } catch(e) {}
  if (typeof navigate === 'function') {
    navigate(currentPage || 'dashboard', true);
  }
}
window.syncData = syncData;

/**
 * Fasilitas Clear Cache: Membersihkan cache browser dan server Apps Script
 */
function bukaModalClearCache() {
  if (typeof confirmDelete === 'function') {
    confirmDelete(
      'Bersihkan seluruh cache aplikasi di browser dan server Google Apps Script?<br><span class="text-xs text-amber-700 mt-2 block font-medium">• Seluruh data terbaru akan dimuat ulang dari database.<br>• Anda tidak akan keluar (logout) dari sistem.</span>',
      function() { actionClearCache(); },
      'Bersihkan Cache Aplikasi'
    );
  } else if (confirm('Bersihkan seluruh cache aplikasi dan server?')) {
    actionClearCache();
  }
}

function actionClearCache(callback) {
  showToast('Sedang membersihkan cache aplikasi & server...', 'info');

  // 1. Bersihkan client memory & sessionStorage
  pageCache = {};
  try {
    for (var k = sessionStorage.length - 1; k >= 0; k--) {
      var keyName = sessionStorage.key(k);
      if (keyName && keyName.indexOf('RT_PAGE_') === 0) {
        sessionStorage.removeItem(keyName);
      }
    }
  } catch(e) {}

  // 2. Bersihkan server cache
  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        showToast(r.message || 'Cache berhasil dibersihkan!', 'success');
      } catch(e) {
        showToast('Cache aplikasi & server berhasil dibersihkan!', 'success');
      }
      if (typeof callback === 'function') {
        callback();
      } else {
        if (typeof currentPage !== 'undefined' && currentPage) {
          navigate(currentPage, true);
        }
      }
    })
    .withFailureHandler(function(err) {
      showToast('Cache lokal browser telah dibersihkan. (' + err.message + ')', 'info');
      if (typeof callback === 'function') callback();
      else if (typeof currentPage !== 'undefined' && currentPage) navigate(currentPage, true);
    })
    .clearAppServerCache();
}

function todayInput() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}

function currentMonthPeriod() {
  const d = new Date();
  return String(d.getMonth()+1).padStart(2,'0') + '-' + d.getFullYear();
}

// ─── Phone Utilities & International Code ───────────────────
var _GLOBAL_KODE_NEGARA_LIST = [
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
  { code: '+1', name: '+1 (USA/Kanada)', short: 'US' },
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

  var sortedCodes = _GLOBAL_KODE_NEGARA_LIST.map(function(k){ return k.code; }).sort(function(a,b){ return b.length - a.length; });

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

// ─── DOM Utilities ────────────────────────────────────────────

function safeText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function safeHTML(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function safeShow(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

function safeHide(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function safeVal(id, val) {
  const el = document.getElementById(id);
  if (!el) return '';
  if (val !== undefined) { el.value = val; return val; }
  return el.value;
}

function getFormData(formId) {
  const form = document.getElementById(formId);
  if (!form) return {};
  const data = {};
  const inputs = form.querySelectorAll('input, select, textarea');
  inputs.forEach(function(input) {
    if (input.name || input.id) {
      const key = input.name || input.id;
      data[key] = input.type === 'checkbox' ? input.checked : input.value;
    }
  });
  return data;
}

// ─── Loading Helpers ──────────────────────────────────────────

function showLoading(tableBodyId, colSpan) {
  showTableLoading(tableBodyId, colSpan);
}

function showTableLoading(tableBodyId, colSpan) {
  const el = document.getElementById(tableBodyId);
  if (el) el.innerHTML = '<tr><td colspan="' + (colSpan||8) + '" class="text-center py-10"><div class="spinner"></div></td></tr>';
}

function showTableEmpty(tableBodyId, colSpan, message) {
  const el = document.getElementById(tableBodyId);
  if (el) el.innerHTML = '<tr><td colspan="' + (colSpan||8) + '"><div class="empty-state"><i class="fa fa-inbox"></i><p>' + (message||'Tidak ada data') + '</p></div></td></tr>';
}

// ─── Error Page ───────────────────────────────────────────────

function showError(msg) {
  const content = document.getElementById('main-content');
  if (content) {
    content.innerHTML = '<div class="card text-center py-10"><div class="text-5xl mb-4">⚠️</div><p class="text-red-500 font-semibold">' + msg + '</p></div>';
  }
}

// ─── Access Denied & Formulir Login ───────────────────────────

function switchLoginTab(tab) {
  var btnAuth = document.getElementById('tab-login-btn-auth');
  var btnReq = document.getElementById('tab-login-btn-req');
  var panelAuth = document.getElementById('panel-login-auth');
  var panelReq = document.getElementById('panel-login-req');

  if (tab === 'auth') {
    if (btnAuth) {
      btnAuth.className = 'flex-1 py-1.5 rounded-lg bg-white text-blue-700 shadow-xs transition';
    }
    if (btnReq) {
      btnReq.className = 'flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 transition';
    }
    if (panelAuth) panelAuth.classList.remove('hidden');
    if (panelReq) panelReq.classList.add('hidden');
  } else {
    if (btnReq) {
      btnReq.className = 'flex-1 py-1.5 rounded-lg bg-white text-blue-700 shadow-xs transition';
    }
    if (btnAuth) {
      btnAuth.className = 'flex-1 py-1.5 rounded-lg text-slate-500 hover:text-slate-700 transition';
    }
    if (panelAuth) panelAuth.classList.add('hidden');
    if (panelReq) panelReq.classList.remove('hidden');
    // Inisialisasi default opsi Nama Lengkap saat tab dibuka
    setReqAccessMethod('nama');
  }
}

/**
 * Eksekusi Login dengan Multi-Identifier (Email / No HP / Nama Akun) + Password (6-10 karakter)
 */
function loginSubmitAction() {
  var identifier = safeVal('login-identifier').trim();
  var password = safeVal('login-password').trim();

  if (!identifier) {
    showToast('Masukkan Email, No. HP, atau Nama Akun Anda', 'error');
    return;
  }
  if (!password) {
    showToast('Masukkan kata sandi Anda', 'error');
    return;
  }
  if (password.length < 6 || password.length > 10) {
    showToast('Kata sandi harus terdiri dari 6 hingga 10 karakter', 'error');
    return;
  }

  var btn = document.getElementById('btn-login-submit');
  var originalHTML = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner w-4 h-4 border-white mr-1.5"></div> Memeriksa kredensial...';
  }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
      }
      try {
        var r = (typeof res === 'string') ? JSON.parse(res) : res;
        if (r.success) {
          showToast(r.message || 'Login berhasil!', 'success');
          var errAlert = document.getElementById('login-error-alert');
          if (errAlert) errAlert.classList.add('hidden');

          var token = r.data && r.data.token ? r.data.token : '';
          if (token) {
            try {
              sessionStorage.setItem('rt_auth_token', token);
              localStorage.setItem('rt_auth_token', token);
            } catch(e) {}
          }
          // Terapkan langsung sesi jika data lengkap tersedia
          if (r.data && r.data.user) {
            document.getElementById('page-access-denied').classList.add('hidden');
            applySessionData({ success: true, data: r.data });
          } else {
            // Muat sesi lengkap dengan token baru fallback
            google.script.run
              .withSuccessHandler(function(sRes) {
                document.getElementById('page-access-denied').classList.add('hidden');
                applySessionData(sRes);
              })
              .getSessionInfo(token);
          }
        } else {
          showToast(r.message || 'Login gagal. Periksa kembali akun atau kata sandi Anda.', 'error');
          var errAlert = document.getElementById('login-error-alert');
          if (errAlert) {
            errAlert.textContent = r.message || 'Login gagal. Periksa kembali akun atau kata sandi Anda.';
            errAlert.classList.remove('hidden');
          }
        }
      } catch(e) {
        showToast('Respon server tidak valid saat login', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = originalHTML;
      }
      showToast('Gagal terhubung: ' + err.message, 'error');
    })
    .loginWithCredentials(identifier, password);
}

// ─── PENGAJUAN HAK AKSES WARGA (3 OPSI) ────────────────────────
let activeReqMethod = 'nama';

function setReqAccessMethod(method) {
  activeReqMethod = method;
  const btnNama = document.getElementById('opt-req-nama');
  const btnNik  = document.getElementById('opt-req-nik');
  const btnNowa = document.getElementById('opt-req-nowa');
  const lbl     = document.getElementById('req-input-label');
  const inp     = document.getElementById('req-identifier-val');
  const icon    = document.getElementById('req-input-icon');
  const hint    = document.getElementById('req-input-hint');
  const alertEl = document.getElementById('req-access-alert');
  if (alertEl) {
    alertEl.className = 'hidden';
    alertEl.innerHTML = '';
  }

  // Reset tampilan ketiga tombol pilihan
  [btnNama, btnNik, btnNowa].forEach(function(b) {
    if (b) {
      b.className = 'py-2 px-1 rounded-lg text-xs font-bold transition flex flex-col items-center justify-center gap-1 bg-white text-slate-700 hover:bg-slate-200 cursor-pointer';
    }
  });

  const activeBtn = (method === 'nik') ? btnNik : (method === 'nowa') ? btnNowa : btnNama;
  if (activeBtn) {
    activeBtn.className = 'py-2 px-1 rounded-lg text-xs font-bold transition flex flex-col items-center justify-center gap-1 bg-blue-600 text-white shadow-xs cursor-pointer';
  }

  if (inp) {
    inp.value = '';
    setTimeout(function() { try { inp.focus(); } catch(e){} }, 50);
  }

  if (method === 'nik') {
    if (lbl) lbl.innerHTML = 'Nomor NIK KTP (16 Digit) <span class="text-red-500">*</span>';
    if (inp) {
      inp.placeholder = 'Contoh: 3308xxxxxxxxxxxx (16 digit)';
      inp.maxLength = 16;
      inp.type = 'text';
      inp.classList.add('font-mono');
    }
    if (icon) icon.className = 'fa fa-id-card absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs';
    if (hint) hint.textContent = 'Masukkan 16 digit Nomor Induk Kependudukan (NIK) Anda sesuai KTP atau Kartu Keluarga.';
  } else if (method === 'nowa') {
    if (lbl) lbl.innerHTML = 'Nomor WhatsApp / No. HP <span class="text-red-500">*</span>';
    if (inp) {
      inp.placeholder = 'Contoh: 081234567890';
      inp.maxLength = 16;
      inp.type = 'tel';
      inp.classList.add('font-mono');
    }
    if (icon) icon.className = 'fab fa-whatsapp absolute left-3.5 top-1/2 -translate-y-1/2 text-emerald-500 text-xs';
    if (hint) hint.textContent = 'Masukkan nomor WhatsApp aktif yang tercatat pada data kependudukan warga RT 10.';
  } else {
    // Default: Nama Lengkap
    if (lbl) lbl.innerHTML = 'Nama Lengkap (Sesuai KTP / KK) <span class="text-red-500">*</span>';
    if (inp) {
      inp.placeholder = 'Masukkan nama lengkap sesuai data warga';
      inp.removeAttribute('maxlength');
      inp.type = 'text';
      inp.classList.remove('font-mono');
    }
    if (icon) icon.className = 'fa fa-user absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs';
    if (hint) hint.textContent = 'Masukkan nama lengkap Anda yang terdaftar pada kartu keluarga atau sensus warga RT 10.';
  }
}

let activeReqPurpose = 'akses'; // 'akses' | 'reset_password'

function setReqPurpose(purpose) {
  activeReqPurpose = purpose || 'akses';
  const btnAkses = document.getElementById('opt-purpose-akses');
  const btnReset = document.getElementById('opt-purpose-reset');
  const descEl = document.getElementById('req-purpose-desc');
  const btnSubmitText = document.getElementById('btn-submit-req-text');

  if (activeReqPurpose === 'reset_password') {
    if (btnReset) {
      btnReset.className = 'py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-amber-600 text-white shadow-xs cursor-pointer';
    }
    if (btnAkses) {
      btnAkses.className = 'py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-white text-slate-700 hover:bg-slate-200 cursor-pointer';
    }
    if (descEl) {
      descEl.textContent = 'Permohonan reset kata sandi menjadi sandi default RT kepada Ketua RT / Super Admin jika Anda lupa kata sandi.';
    }
    if (btnSubmitText) {
      btnSubmitText.textContent = 'Ajukan Reset Kata Sandi ke Default';
    }
  } else {
    // Default: 'akses'
    if (btnAkses) {
      btnAkses.className = 'py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-blue-600 text-white shadow-xs cursor-pointer';
    }
    if (btnReset) {
      btnReset.className = 'py-2 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 bg-white text-slate-700 hover:bg-slate-200 cursor-pointer';
    }
    if (descEl) {
      descEl.textContent = 'Pengajuan akun baru bagi warga yang belum pernah terdaftar di aplikasi.';
    }
    if (btnSubmitText) {
      btnSubmitText.textContent = 'Kirim Pengajuan Hak Akses';
    }
  }
}

function requestAccess() {
  const inp = document.getElementById('req-identifier-val');
  const val = inp ? inp.value.trim() : '';
  const alertEl = document.getElementById('req-access-alert');
  if (alertEl) {
    alertEl.className = 'hidden';
    alertEl.innerHTML = '';
  }

  var labelOpsi = (activeReqMethod === 'nik') ? 'Nomor NIK' : (activeReqMethod === 'nowa') ? 'Nomor WhatsApp / HP' : 'Nama Lengkap';
  if (!val) {
    showToast('Mohon masukkan ' + labelOpsi + ' Anda', 'warning');
    if (alertEl) {
      alertEl.className = 'bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl p-3 flex items-start gap-2.5 text-left';
      alertEl.innerHTML = '<i class="fa fa-exclamation-circle text-amber-500 mt-0.5 text-base flex-shrink-0"></i><div><b>Peringatan:</b> Mohon isi ' + labelOpsi + ' Anda terlebih dahulu.</div>';
    }
    if (inp) inp.focus();
    return;
  }

  var btn = document.getElementById('btn-submit-req-access');
  var origHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner w-4 h-4 border-white mr-1.5 inline-block"></div> Memeriksa Data Warga...';
  }

  google.script.run
    .withSuccessHandler(function(res) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      try {
        const result = (typeof res === 'string') ? JSON.parse(res) : res;
        if (result && result.success) {
          showToast(result.message, 'success');
          if (alertEl) {
            alertEl.className = 'bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs rounded-xl p-3.5 flex items-start gap-2.5 text-left shadow-xs';
            alertEl.innerHTML = '<i class="fa fa-check-circle text-emerald-600 mt-0.5 text-base flex-shrink-0"></i><div>' +
              '<p class="font-bold text-emerald-900">' + (activeReqPurpose === 'reset_password' ? 'Permohonan Reset Terkirim!' : 'Pengajuan Berhasil Terkirim!') + '</p>' +
              '<p class="text-[11px] text-emerald-700 mt-1 leading-relaxed">' + result.message + '</p>' +
              '</div>';
          }
          if (inp) inp.value = '';
        } else {
          showToast(result.message, 'error');
          if (alertEl) {
            var extraBtn = '';
            if (result.alreadyRegistered && activeReqPurpose === 'akses') {
              extraBtn = '<div class="mt-2.5">' +
                '<button type="button" onclick="setReqPurpose(\'reset_password\'); requestAccess();" class="py-1.5 px-3 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold cursor-pointer transition flex items-center gap-1.5">' +
                '<i class="fa fa-key"></i> Ajukan Reset Kata Sandi Sekarang' +
                '</button>' +
                '</div>';
            }
            alertEl.className = 'bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded-xl p-3.5 flex items-start gap-2.5 text-left shadow-xs';
            alertEl.innerHTML = '<i class="fa fa-times-circle text-rose-600 mt-0.5 text-base flex-shrink-0"></i><div>' +
              '<p class="font-bold text-rose-900">Pengajuan Tidak Dapat Diproses</p>' +
              '<p class="text-[11px] text-rose-700 mt-1 leading-relaxed">' + result.message + '</p>' +
              extraBtn +
              '</div>';
          }
        }
      } catch(e) {
        showToast('Terjadi kesalahan memproses respon server.', 'error');
      }
    })
    .withFailureHandler(function(err) {
      if (btn) { btn.disabled = false; btn.innerHTML = origHtml; }
      showToast(err.message, 'error');
      if (alertEl) {
        alertEl.className = 'bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded-xl p-3 flex items-start gap-2 text-left';
        alertEl.innerHTML = '<i class="fa fa-times-circle text-rose-600 mt-0.5 flex-shrink-0"></i><div><b>Gagal Terhubung:</b> ' + err.message + '</div>';
      }
    })
    .requestAccess(activeReqMethod, val, activeReqPurpose);
}

// ─── UBAH KATA SANDI MANDIRI ──────────────────────────────────

function bukaModalGantiPasswordMandiri() {
  if (!currentUser) return;
  safeText('self-pwd-user-name', currentUser.nama || 'Pengguna');
  safeText('self-pwd-user-role', (currentUser.role || 'Warga') + (currentUser.username ? ' (' + currentUser.username + ')' : ''));
  safeVal('self-pwd-old', '');
  safeVal('self-pwd-new', '');
  safeVal('self-pwd-confirm', '');
  cekPanjangPasswordSelf('');
  openModal('modal-ubah-password-mandiri');
}

function cekPanjangPasswordSelf(val) {
  var len = (val || '').length;
  var counterEl = document.getElementById('text-self-pwd-counter');
  var hintEl = document.getElementById('text-self-pwd-hint');
  if (counterEl) counterEl.textContent = len + ' / 10 karakter';
  if (hintEl) {
    if (len > 0 && len < 6) {
      hintEl.classList.remove('hidden');
    } else {
      hintEl.classList.add('hidden');
    }
  }
}

function simpanGantiPasswordMandiriAction() {
  var oldPwd = safeVal('self-pwd-old').trim();
  var newPwd = safeVal('self-pwd-new').trim();
  var confirmPwd = safeVal('self-pwd-confirm').trim();

  if (!oldPwd) {
    showToast('Kata sandi saat ini wajib diisi', 'error');
    return;
  }
  if (!newPwd) {
    showToast('Kata sandi baru wajib diisi', 'error');
    return;
  }
  if (newPwd.length < 6 || newPwd.length > 10) {
    showToast('Kata sandi baru harus terdiri dari 6 hingga 10 karakter', 'error');
    return;
  }
  if (newPwd !== confirmPwd) {
    showToast('Konfirmasi kata sandi baru tidak cocok', 'error');
    return;
  }

  var token = '';
  try {
    token = sessionStorage.getItem('rt_auth_token') || localStorage.getItem('rt_auth_token') || '';
  } catch(e) {}

  google.script.run
    .withSuccessHandler(function(res) {
      try {
        var r = JSON.parse(res);
        showToast(r.message, r.success ? 'success' : 'error');
        if (r.success) {
          closeModal('modal-ubah-password-mandiri');
          if (currentUser) currentUser.mustChangePassword = false;
          safeHide('banner-wajib-ubah-password');
        }
      } catch(e){}
    })
    .withFailureHandler(function(err) {
      showToast(err.message, 'error');
    })
    .changeSelfPassword(oldPwd, newPwd, token);
}

// ─── PROFIL LENGKAP PENGGUNA (DATA WARGA) ─────────────────────

function bukaModalProfilUser() {
  if (!currentUser) {
    showToast('Silakan login terlebih dahulu', 'warning');
    return;
  }

  var modal = document.getElementById('modal-profil-user');
  if (!modal) return;

  safeText('profil-nama', currentUser.nama || 'Pengguna');
  safeText('profil-role-badge', 'Tingkat Akses: ' + (currentUser.role || 'Warga'));

  var elLoading = document.getElementById('profil-loading');
  var elContent = document.getElementById('profil-content');
  if (elLoading) elLoading.classList.remove('hidden');
  if (elContent) elContent.classList.add('hidden');

  openModal('modal-profil-user');

  var token = '';
  try {
    token = sessionStorage.getItem('rt_auth_token') || localStorage.getItem('rt_auth_token') || '';
  } catch(e) {}

  if (typeof google !== 'undefined' && google.script && google.script.run) {
    google.script.run
      .withSuccessHandler(function(res) {
        if (elLoading) elLoading.classList.add('hidden');
        if (elContent) elContent.classList.remove('hidden');

        try {
          var r = (typeof res === 'string') ? JSON.parse(res) : res;
          if (r && r.success && r.data) {
            var d = r.data;
            safeText('profil-nama', d.nama || currentUser.nama || '-');
            safeText('profil-role-badge', 'Tingkat Akses: ' + (d.role || currentUser.role || 'Warga'));
            safeText('profil-nik', d.nik || '-');
            safeText('profil-nokk', d.noKK || '-');
            safeText('profil-hubkel', d.hubKeluarga || 'Warga');
            safeText('profil-gender', d.jenisKelamin || '-');
            safeText('profil-norumah', d.noRumah || '-');
            safeText('profil-statustinggal', d.statusTinggal || 'Tetap');
            safeText('profil-alamat', d.alamat || '-');
            safeText('profil-nohp', d.noHp || '-');
            safeText('profil-pekerjaan', d.pekerjaan || '-');
            safeText('profil-ttl', d.tempatTanggalLahir || '-');
            safeText('profil-agama', d.agama || '-');
            safeText('profil-akun', d.username || d.nama || '-');
          } else {
            showToast('Gagal memuat detail warga: ' + (r ? r.message : 'Unknown error'), 'error');
          }
        } catch(e) {
          console.error('Error parsing profil warga:', e);
        }
      })
      .withFailureHandler(function(err) {
        if (elLoading) elLoading.classList.add('hidden');
        if (elContent) elContent.classList.remove('hidden');
        showToast('Gagal memuat profil: ' + err.message, 'error');
      })
      .getProfilWargaLoggedIn(token);
  }
}

// ─── Sub-tab Helper ───────────────────────────────────────────

function switchTab(tabBtnId, tabContentId) {
  // Nonaktifkan semua tab dalam container yang sama
  const btn = document.getElementById(tabBtnId);
  if (!btn) return;
  const container = btn.closest('.sub-tab-bar');
  if (container) {
    container.querySelectorAll('.sub-tab-btn').forEach(function(b) { b.classList.remove('active'); });
  }
  btn.classList.add('active');

  // Sembunyikan semua panel dalam parent yang sama
  const panel = document.getElementById(tabContentId);
  if (!panel) return;
  const parentSection = panel.parentElement;
  if (parentSection) {
    parentSection.querySelectorAll('[data-tab-panel]').forEach(function(p) { p.classList.add('hidden'); });
  }
  panel.classList.remove('hidden');
}

// ─── PWA & Logout Helpers ─────────────────────────────────────

let _deferredPrompt = null;
window.addEventListener('beforeinstallprompt', function(e) {
  e.preventDefault();
  _deferredPrompt = e;
  var btn = document.getElementById('btn-install-pwa');
  if (btn) btn.classList.remove('hidden');
});

function promptInstallPWA() {
  if (_deferredPrompt) {
    _deferredPrompt.prompt();
    _deferredPrompt.userChoice.then(function(choiceResult) {
      if (choiceResult.outcome === 'accepted') {
        showToast('Aplikasi berhasil ditambahkan ke layar HP!', 'success');
      }
      _deferredPrompt = null;
    });
  } else {
    showToast('Buka menu titik tiga browser Chrome, lalu pilih "Tambahkan ke Layar Utama" (Add to Home screen).', 'info');
  }
}

function refreshCurrentPageData() {
  showToast('Memperbarui data halaman...', 'info');
  if (currentPage) {
    navigate(currentPage, true);
  } else {
    window.location.reload();
  }
}

function logoutAction() {
  var token = '';
  try {
    token = sessionStorage.getItem('rt_auth_token') || localStorage.getItem('rt_auth_token') || '';
    sessionStorage.clear();
    localStorage.removeItem('rt_auth_token');
  } catch(e) {}

  currentUser = null;
  userAkses = {};
  appConfig = {};

  var appMain = document.getElementById('app-main');
  if (appMain) appMain.classList.add('hidden');

  var pageDenied = document.getElementById('page-access-denied');
  if (pageDenied) pageDenied.classList.remove('hidden');

  safeVal('login-password', '');
  switchLoginTab('auth');

  showToast('Anda telah berhasil keluar dari sistem', 'info');

  if (typeof google !== 'undefined' && google.script && google.script.run && token) {
    try {
      google.script.run.logoutUser(token);
    } catch(e) {}
  }
}

// ─── Keyboard Shortcuts ───────────────────────────────────────

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    closeAllModals();
    closeConfirm();
    closeMobileMenu();
  }
});

// ─── Startup ──────────────────────────────────────────────────

function startApp() {
  if (_appStarted) return;
  _appStarted = true;
  setTimeout(initApp, 50);
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}

// Fallback safety timeout jika event DOMContentLoaded terlewat oleh iframe Apps Script
setTimeout(startApp, 1500);

// ─── Mobile Auto-Card Table Enhancer ──────────────────────────
window.enhanceMobileTables = function() {
  var tables = document.querySelectorAll('.table-container > table, #main-content .overflow-x-auto > table');
  tables.forEach(function(table) {
    if (table.classList.contains('no-mobile-card') || table.closest('.surat-container') || table.closest('[id^="lembar-cetak"]')) {
      return;
    }
    var headers = [];
    var ths = table.querySelectorAll('thead tr:first-child th');
    ths.forEach(function(th) {
      var txt = (th.textContent || '').replace(/\s+/g, ' ').trim();
      headers.push(txt);
    });
    if (!headers.length) return;

    var rows = table.querySelectorAll('tbody tr');
    rows.forEach(function(tr) {
      var tds = tr.children;
      if (!tds || !tds.length) return;
      if (tds.length === 1 && tds[0].hasAttribute('colspan')) {
        if (!tr.classList.contains('mobile-card-empty')) tr.classList.add('mobile-card-empty');
        return;
      }
      if (tr.classList.contains('mobile-card-empty')) tr.classList.remove('mobile-card-empty');

      for (var i = 0; i < tds.length; i++) {
        var td = tds[i];
        if (td.tagName !== 'TD') continue;
        var label = headers[i] || '';
        if (!td.hasAttribute('data-label') || td.getAttribute('data-label') !== label) {
          td.setAttribute('data-label', label);
        }
        if (i === 0) {
          if (!td.classList.contains('mobile-card-title')) td.classList.add('mobile-card-title');
        } else if (label && /^(aksi|action|kelola|opsi)$/i.test(label)) {
          if (!td.classList.contains('mobile-card-actions')) td.classList.add('mobile-card-actions');
        }
      }
    });
  });
};

(function initMobileTableObserver() {
  var _timer = null;
  function scheduleEnhance() {
    if (_timer) clearTimeout(_timer);
    _timer = setTimeout(function() {
      if (typeof window.enhanceMobileTables === 'function') window.enhanceMobileTables();
    }, 60);
  }
  if (typeof MutationObserver !== 'undefined') {
    var obs = new MutationObserver(function(mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.type === 'childList' && m.target && (m.target.tagName === 'TBODY' || m.target.id === 'main-content' || (m.target.closest && m.target.closest('#main-content')))) {
          scheduleEnhance();
          break;
        }
      }
    });
    var attach = function() {
      if (document.body) obs.observe(document.body, { childList: true, subtree: true });
      scheduleEnhance();
    };
    if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', attach);
    else attach();
  }
})();

// ─── Upper Bar Dropdown Controls (Roda Gerigi & Profil) ───────
window.closeHeaderDropdowns = function() {
  document.querySelectorAll('.header-dropdown-panel').forEach(function(panel) {
    panel.classList.add('hidden');
  });
};

window.toggleHeaderDropdown = function(panelId, ev) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  var target = document.getElementById(panelId);
  if (!target) return;
  var wasHidden = target.classList.contains('hidden');
  window.closeHeaderDropdowns();
  if (wasHidden) target.classList.remove('hidden');
};

document.addEventListener('click', function(e) {
  if (!e.target.closest || (!e.target.closest('#wrap-header-settings-menu') && !e.target.closest('#wrap-header-user-menu'))) {
    window.closeHeaderDropdowns();
  }
});

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') window.closeHeaderDropdowns();
});