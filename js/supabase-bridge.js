/**
 * supabase-bridge.js
 * Jembatan google.script.run -> Supabase (PostgreSQL + RPC + Fetch Pages)
 * Memungkinkan aplikasi RT berjalan penuh di Cloudflare Pages tanpa Google Apps Script.
 */
(function () {
  var cfg = window.APP_CONFIG || {};
  var sb = (window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_PUBLISHABLE_KEY)
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY)
    : null;

  window._sb = sb;

  function ok(data, message) {
    return JSON.stringify({ success: true, data: data !== undefined ? data : null, message: message || 'Berhasil' });
  }
  function fail(message) {
    return JSON.stringify({ success: false, data: null, message: message || 'Terjadi kesalahan' });
  }
  function genId(prefix) {
    return prefix + '-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900);
  }
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function nowStr() {
    var d = new Date();
    return todayStr() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
  }

  async function selectAll(table, orderCol, ascending) {
    if (!sb) throw new Error('Koneksi Supabase belum siap.');
    var q = sb.from(table).select('*');
    if (orderCol) q = q.order(orderCol, { ascending: ascending !== false });
    var res = await q;
    if (res.error) throw new Error(res.error.message);
    return res.data || [];
  }

  async function insertRow(table, row) {
    var res = await sb.from(table).insert([row]).select();
    if (res.error) throw new Error(res.error.message);
    return res.data && res.data[0] ? res.data[0] : row;
  }

  async function updateRow(table, pkCol, pkVal, patch) {
    var res = await sb.from(table).update(patch).eq(pkCol, pkVal).select();
    if (res.error) throw new Error(res.error.message);
    return res.data && res.data[0] ? res.data[0] : patch;
  }

  async function deleteRow(table, pkCol, pkVal) {
    var res = await sb.from(table).delete().eq(pkCol, pkVal);
    if (res.error) throw new Error(res.error.message);
    return true;
  }

  async function logAct(modul, aksi, detail) {
    try {
      var u = getSessionUser();
      await insertRow('log_aktivitas', {
        ID_Log: genId('LOG'),
        Timestamp: nowStr(),
        User_Email: (u && (u.email || u.username)) || 'system',
        Nama_User: (u && u.nama) || 'System',
        Modul: modul || 'sistem',
        Aksi: aksi || 'info',
        Detail: detail || '',
        IP: 'Cloudflare-Pages'
      });
    } catch (e) {}
  }

  function getSessionUser() {
    try {
      var raw = localStorage.getItem('RT_SUPABASE_SESSION');
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  function setSessionUser(u) {
    try {
      if (u) localStorage.setItem('RT_SUPABASE_SESSION', JSON.stringify(u));
      else localStorage.removeItem('RT_SUPABASE_SESSION');
    } catch (e) {}
  }

  var ACCESS_ROLES = [
    'Super Admin', 'Ketua RT', 'Sekretaris', 'Bendahara',
    'Seksi Inventaris', 'Seksi Sosial', 'Seksi 17an',
    'Seksi Tabungan', 'Seksi Arisan', 'Seksi Keamanan',
    'Admin', 'Petugas', 'Warga'
  ];

  var DEFAULT_ACCESS_MATRIX = {
    dashboard:   { 'Super Admin': ['view'], 'Ketua RT': ['view'], 'Sekretaris': ['view'], 'Bendahara': ['view'], 'Seksi Inventaris': ['view'], 'Seksi Sosial': ['view'], 'Seksi 17an': ['view'], 'Seksi Tabungan': ['view'], 'Seksi Arisan': ['view'], 'Seksi Keamanan': ['view'], 'Admin': ['view'], 'Petugas': ['view'], 'Warga': ['view'] },
    warga:       { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Sekretaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    anggota:     { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Sekretaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    pengurus:    { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Sekretaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    inventaris:  { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Seksi Inventaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    pembelian:   { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Seksi Inventaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    peminjaman:  { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Seksi Inventaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view','add'], 'Warga': ['view','add'] },
    tabungan:    { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Seksi Tabungan': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    iuran:       { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Bendahara': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    arisan:      { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Seksi Arisan': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    kas:         { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Bendahara': ['view','add','edit','delete'], 'Seksi Sosial': ['view','add','edit','delete'], 'Seksi 17an': ['view','add','edit','delete'], 'Seksi Inventaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    pengumuman:  { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Sekretaris': ['view','add','edit','delete'], 'Bendahara': ['view','add','edit','delete'], 'Seksi Inventaris': ['view','add','edit','delete'], 'Seksi Sosial': ['view','add','edit','delete'], 'Seksi 17an': ['view','add','edit','delete'], 'Seksi Tabungan': ['view','add','edit','delete'], 'Seksi Arisan': ['view','add','edit','delete'], 'Seksi Keamanan': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view','add'], 'Warga': ['view'] },
    surat:       { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Sekretaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view','add'] },
    usulan:      { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Sekretaris': ['view','add','edit','delete'], 'Seksi Sosial': ['view','add','edit','delete'], 'Bendahara': ['view','add'], 'Seksi Inventaris': ['view','add'], 'Seksi 17an': ['view','add'], 'Seksi Tabungan': ['view','add'], 'Seksi Arisan': ['view','add'], 'Seksi Keamanan': ['view','add'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view','add'], 'Warga': ['view','add'] },
    notulen:     { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Sekretaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view'], 'Warga': ['view'] },
    ronda:       { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Seksi Keamanan': ['view','add','edit','delete'], 'Sekretaris': ['view','add','edit','delete'], 'Admin': ['view','add','edit','delete'], 'Petugas': ['view','add'], 'Warga': ['view'] },
    laporan:     { 'Super Admin': ['view'], 'Ketua RT': ['view'], 'Sekretaris': ['view'], 'Bendahara': ['view'], 'Seksi Inventaris': ['view'], 'Seksi Sosial': ['view'], 'Seksi 17an': ['view'], 'Seksi Tabungan': ['view'], 'Seksi Arisan': ['view'], 'Seksi Keamanan': ['view'], 'Admin': ['view'], 'Petugas': ['view'], 'Warga': ['view'] },
    users:       { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Admin': ['view'], 'Petugas': [], 'Warga': [] },
    database:    { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Admin': [], 'Petugas': [], 'Warga': [] },
    log:         { 'Super Admin': ['view','delete'], 'Ketua RT': ['view','delete'], 'Admin': ['view'], 'Petugas': [], 'Warga': [] },
    pengaturan:  { 'Super Admin': ['view','edit'], 'Ketua RT': ['view'], 'Admin': [], 'Petugas': [], 'Warga': [] },
    persetujuan: { 'Super Admin': ['view','add','edit','delete'], 'Ketua RT': ['view','add','edit','delete'], 'Sekretaris': ['view','add'], 'Bendahara': ['view','add'], 'Seksi Inventaris': ['view','add'], 'Seksi Sosial': ['view','add'], 'Seksi 17an': ['view','add'], 'Seksi Tabungan': ['view','add'], 'Seksi Arisan': ['view','add'], 'Seksi Keamanan': ['view','add'], 'Admin': ['view','add'], 'Petugas': ['view','add'], 'Warga': ['view','add'] }
  };

  function normalizeRoleName(role) {
    var r = String(role || '').trim().toLowerCase();
    for (var i = 0; i < ACCESS_ROLES.length; i++) {
      if (ACCESS_ROLES[i].toLowerCase() === r) return ACCESS_ROLES[i];
    }
    if (r === 'superadmin') return 'Super Admin';
    if (r === 'ketuart') return 'Ketua RT';
    return 'Warga';
  }

  function parseRoleMatrixConfig(cfg) {
    if (!cfg || !cfg.ROLE_ACCESS_MATRIX) return {};
    try {
      var parsed = typeof cfg.ROLE_ACCESS_MATRIX === 'string'
        ? JSON.parse(cfg.ROLE_ACCESS_MATRIX)
        : cfg.ROLE_ACCESS_MATRIX;
      return (parsed && typeof parsed === 'object') ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function getDefaultPermsFor(modul, role) {
    var modDef = DEFAULT_ACCESS_MATRIX[modul];
    if (modDef) {
      if (Array.isArray(modDef[role])) return modDef[role].slice();
      if (modul === 'users' || modul === 'database' || modul === 'log' || modul === 'pengaturan') return [];
      return Array.isArray(modDef['Warga']) ? modDef['Warga'].slice() : ['view'];
    }
    // Menu baru hasil auto-discovery yang belum ada di DEFAULT_ACCESS_MATRIX
    if (role === 'Super Admin' || role === 'Ketua RT' || role === 'Admin') {
      return ['view', 'add', 'edit', 'delete'];
    }
    return ['view'];
  }

  function buildEffectiveRoleMatrix(cfg, discoveredModuleKeys) {
    var custom = parseRoleMatrixConfig(cfg);
    var allModules = Object.keys(DEFAULT_ACCESS_MATRIX);
    if (Array.isArray(discoveredModuleKeys)) {
      discoveredModuleKeys.forEach(function (m) {
        if (m && allModules.indexOf(m) === -1) allModules.push(m);
      });
    }
    // Sertakan juga modul yang pernah tersimpan di custom (kecuali jika filter dilakukan di UI)
    var effective = {};
    ACCESS_ROLES.forEach(function (role) {
      effective[role] = {};
      var customRole = custom[role] || {};
      allModules.forEach(function (modul) {
        if (Array.isArray(customRole[modul])) {
          effective[role][modul] = customRole[modul].filter(function (a) {
            return a === 'view' || a === 'add' || a === 'edit' || a === 'delete';
          });
        } else {
          effective[role][modul] = getDefaultPermsFor(modul, role);
        }
      });
    });
    // Pengaman agar Super Admin tidak pernah terkunci dari pengaturan hak akses
    effective['Super Admin'].users = ['view', 'add', 'edit', 'delete'];
    effective['Super Admin'].pengaturan = ['view', 'add', 'edit', 'delete'];
    return effective;
  }

  function getFullAksesMap(role, cfg, discoveredModuleKeys) {
    var normRole = normalizeRoleName(role);
    var effective = buildEffectiveRoleMatrix(cfg || {}, discoveredModuleKeys);
    var map = {};
    var rolePerms = effective[normRole] || effective['Warga'] || {};
    Object.keys(rolePerms).forEach(function (m) {
      map[m] = rolePerms[m].slice();
    });
    if (map.pengaturan && !map.settings) {
      map.settings = map.pengaturan.slice();
    }
    return map;
  }

  async function loadConfigMap() {
    var rows = await selectAll('pengaturan');
    var cfg = {};
    rows.forEach(function (r) { if (r.Kunci) cfg[r.Kunci] = r.Nilai; });
    return cfg;
  }

  // ── Daftar Handler API Pengganti Google Apps Script ─────────────
  var API = {
    // 1. Page Loader (SPA)
    getPageHtml: async function (pageName) {
      var res = await fetch('./pages/' + pageName + '.html?_v=' + Date.now());
      if (!res.ok) return '<div class="p-8 text-red-500">Halaman tidak ditemukan: ' + pageName + '</div>';
      return await res.text();
    },
    getPageChunk: async function () { return ''; },
    clearServerCache: async function () { return ok(null, 'Cache server berhasil dibersihkan'); },

    // 2. Auth & Session
    loginWithCredentials: async function (identifier, password) {
      var res = await sb.rpc('rpc_login_rt', { p_username: identifier, p_password: password });
      if (res.error) return fail(res.error.message);
      var out = res.data;
      if (!out || !out.success) return fail((out && out.message) || 'Username atau kata sandi salah.');
      var u = out.user;
      var cfg = {};
      try { cfg = await loadConfigMap(); } catch (e) {}
      var token = 'sb-' + u.id_user + '-' + Date.now();
      setSessionUser(u);
      await logAct('auth', 'login', 'Login berhasil: ' + u.username);
      var discovered = (typeof window.discoverAppModuleKeys === 'function') ? window.discoverAppModuleKeys() : [];
      return JSON.stringify({
        success: true,
        message: 'Login berhasil!',
        data: {
          loggedIn: true,
          token: token,
          user: u,
          akses: getFullAksesMap(u.role, cfg, discovered),
          config: cfg
        }
      });
    },
    loginWithPassword: async function (u, p) { return API.loginWithCredentials(u, p); },
    loginUser: async function (u, p) { return API.loginWithCredentials(u, p); },
    getSessionInfo: async function (token) {
      var u = getSessionUser();
      var cfg = {};
      try { cfg = await loadConfigMap(); } catch (e) {}
      if (!u || !token) {
        return JSON.stringify({ success: true, data: { loggedIn: false, email: '', config: cfg } });
      }
      var discovered = (typeof window.discoverAppModuleKeys === 'function') ? window.discoverAppModuleKeys() : [];
      return JSON.stringify({
        success: true,
        data: {
          loggedIn: true,
          token: token,
          user: u,
          akses: getFullAksesMap(u.role, cfg, discovered),
          config: cfg
        }
      });
    },
    verifySession: async function () { return API.getSessionInfo(localStorage.getItem('rt_auth_token') || ''); },
    getCurrentUser: async function () {
      var u = getSessionUser();
      return u ? ok(u) : fail('Belum login');
    },
    logoutUser: async function () {
      setSessionUser(null);
      return ok(null, 'Logout berhasil');
    },
    changeSelfPassword: async function (oldPass, newPass) {
      var u = getSessionUser();
      if (!u) return fail('Sesi tidak ditemukan');
      var res = await sb.rpc('rpc_change_password_rt', {
        p_username: u.username,
        p_old_password: oldPass,
        p_new_password: newPass
      });
      if (res.error) return fail(res.error.message);
      return JSON.stringify(res.data);
    },
    changeUserPassword: async function (oldPass, newPass) { return API.changeSelfPassword(oldPass, newPass); },
    getProfilWargaLoggedIn: async function () {
      var u = getSessionUser();
      if (!u) return fail('Sesi tidak ditemukan');
      return ok({
        nama: u.nama,
        role: u.role,
        username: u.username,
        noHp: u.no_hp || '-',
        noKK: u.nomor_kk || '-',
        nik: '-',
        hubKeluarga: 'Pengurus / Warga',
        jenisKelamin: '-',
        noRumah: '-',
        statusTinggal: 'Tetap',
        alamat: '-',
        pekerjaan: '-',
        tempatTanggalLahir: '-',
        agama: '-'
      });
    },

    // 3. Config / Pengaturan
    getAllConfig: async function () {
      return ok(await loadConfigMap());
    },
    saveBulkConfig: async function (obj) {
      var keys = Object.keys(obj || {});
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        await sb.from('pengaturan').upsert([{ Kunci: k, Nilai: String(obj[k] !== undefined ? obj[k] : ''), Tgl_Update: nowStr() }], { onConflict: 'Kunci' });
      }
      await logAct('pengaturan', 'edit', 'Menyimpan ' + keys.length + ' pengaturan');
      return ok(null, keys.length + ' pengaturan berhasil disimpan');
    },

    // 4. Dashboard
    getDashboardData: async function () {
      var [warga, anggota, kas, pengumuman, pinjam, notulen, iuran] = await Promise.all([
        selectAll('warga'), selectAll('anggota'), selectAll('kas'),
        selectAll('pengumuman'), selectAll('peminjaman'),
        selectAll('notulen_rapat'), selectAll('iuran')
      ]);
      var saldoKas = 0;
      var kasPerJenis = { Utama: 0, Sosial: 0, '17an': 0, Inventaris: 0, Lain: 0 };
      kas.forEach(function (k) {
        if (k.Status === 'Dibatalkan') return;
        var sign = (k.Jenis_Transaksi === 'Masuk' || k.Jenis_Transaksi === 'Pemasukan') ? 1 : -1;
        var jml = sign * Number(k.Jumlah || 0);
        saldoKas += jml;
        var jenis = k.Jenis_Kas || 'Utama';
        if (kasPerJenis[jenis] === undefined) kasPerJenis[jenis] = 0;
        kasPerJenis[jenis] += jml;
      });
      var aktifKK = warga.filter(function (w) { return w.Status === 'Aktif'; });
      var aktifAngg = anggota.filter(function (a) { return a.Status_Hidup !== 'Meninggal'; });

      // Notulen rapat bulan terakhir dibuat
      var namaBulan = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
      var notulenDated = (notulen || []).map(function (n) {
        var dt = n.Tanggal ? new Date(n.Tanggal) : null;
        var valid = dt && !isNaN(dt.getTime());
        return { row: n, ts: valid ? dt.getTime() : 0, ym: valid ? (dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0')) : '', label: valid ? (namaBulan[dt.getMonth()] + ' ' + dt.getFullYear()) : '' };
      }).sort(function (a, b) { return b.ts - a.ts; });
      var latestYm = notulenDated.length && notulenDated[0].ym ? notulenDated[0].ym : '';
      var latestBulanLabel = notulenDated.length && notulenDated[0].label ? notulenDated[0].label : '';
      var notulenBulanList = latestYm
        ? notulenDated.filter(function (x) { return x.ym === latestYm; }).map(function (x) { return x.row; })
        : notulenDated.slice(0, 3).map(function (x) { return x.row; });

      // Laporan tunggakan iuran per KK
      var wMap = {};
      warga.forEach(function (w) { wMap[w.ID_KK] = w; if (w.No_KK) wMap[w.No_KK] = w; });
      var totTunggakan = 0;
      var tunggakanByKK = {};
      (iuran || []).forEach(function (r) {
        if (r.Status === 'Dispensasi') return;
        var sisa = Math.max(0, Number(r.Total_Iuran || 0) - Number(r.Total_Dibayar || 0));
        if (sisa > 0) {
          totTunggakan += sisa;
          var key = r.ID_KK || r.Nomor_KK || r.Nama_Warga || '-';
          if (!tunggakanByKK[key]) {
            var wObj = wMap[r.ID_KK] || wMap[r.Nomor_KK];
            tunggakanByKK[key] = {
              id_kk: r.ID_KK || r.Nomor_KK || '-',
              nama_kk: r.Nama_Warga || (wObj && wObj.Nama_Kepala) || '-',
              no_rumah: (wObj && wObj.No_Rumah) || r.No_Rumah || '-',
              jumlah_periode: 0,
              total_tunggakan: 0
            };
          }
          tunggakanByKK[key].jumlah_periode++;
          tunggakanByKK[key].total_tunggakan += sisa;
        }
      });
      var tunggakanList = Object.keys(tunggakanByKK).map(function (k) { return tunggakanByKK[k]; })
        .sort(function (a, b) { return b.total_tunggakan - a.total_tunggakan; });

      return ok({
        statistik: {
          total_kk: aktifKK.length,
          total_warga: aktifKK.length + aktifAngg.length,
          kas_total: saldoKas,
          kas_utama: kasPerJenis.Utama || 0,
          iuran_persen: 0
        },
        kas_per_jenis: kasPerJenis,
        pengumuman_terbaru: pengumuman.filter(function (p) { return p.Status === 'Aktif'; }).slice(0, 5),
        peminjaman_aktif: pinjam.filter(function (p) { return p.Status === 'Dipinjam'; }),
        notulen_terakhir_bulan: latestBulanLabel,
        notulen_terakhir_list: notulenBulanList,
        tunggakan_iuran: {
          total_nominal: totTunggakan,
          total_kk: tunggakanList.length,
          list: tunggakanList
        }
      });
    },

    // 5. Warga & Anggota
    getWargaPageData: async function () {
      var [kk, angg] = await Promise.all([selectAll('warga', 'No_Urut', true), selectAll('anggota')]);
      var kkMap = {};
      kk.forEach(function (w) { kkMap[w.ID_KK] = w.Nama_Kepala; });
      var countMap = {};
      angg.forEach(function (a) {
        if (a.Status_Hidup !== 'Meninggal') countMap[a.ID_KK] = (countMap[a.ID_KK] || 0) + 1;
        a.Nama_Kepala = kkMap[a.ID_KK] || '-';
      });
      kk.forEach(function (w) { w.Jumlah_Anggota = countMap[w.ID_KK] || 0; });
      return ok({
        kk: kk,
        anggota: angg,
        stats: {
          total_kk: kk.filter(function (w) { return w.Status === 'Aktif'; }).length,
          total_anggota: angg.length,
          anggota_hidup: angg.filter(function (a) { return a.Status_Hidup !== 'Meninggal'; }).length,
          kk_pindah: kk.filter(function (w) { return w.Status !== 'Aktif'; }).length
        }
      });
    },
    getAllKK: async function () { return ok(await selectAll('warga', 'No_Urut', true)); },
    getAllWarga: async function () { return ok(await selectAll('warga', 'No_Urut', true)); },
    addKK: async function (data) {
      var id = genId('KK');
      var row = Object.assign({ ID_KK: id, Status: 'Aktif' }, data);
      await insertRow('warga', row);
      await logAct('warga', 'add', 'Tambah KK: ' + (data.Nama_Kepala || id));
      return ok({ id: id }, 'Data Kepala Keluarga berhasil ditambahkan');
    },
    updateKK: async function (id, data) {
      await updateRow('warga', 'ID_KK', id, data);
      await logAct('warga', 'edit', 'Update KK: ' + id);
      return ok({ id: id }, 'Data Kepala Keluarga berhasil diperbarui');
    },
    deleteKK: async function (id) {
      await deleteRow('warga', 'ID_KK', id);
      await logAct('warga', 'delete', 'Hapus KK: ' + id);
      return ok(null, 'Data Kepala Keluarga berhasil dihapus');
    },
    getAllAnggota: async function (idKK) {
      var [angg, kk] = await Promise.all([selectAll('anggota'), selectAll('warga')]);
      var kkMap = {};
      kk.forEach(function (w) { kkMap[w.ID_KK] = w.Nama_Kepala; });
      var list = angg.map(function (a) { a.Nama_Kepala = kkMap[a.ID_KK] || '-'; return a; });
      if (idKK && idKK !== 'ALL') list = list.filter(function (a) { return a.ID_KK === idKK; });
      return ok(list);
    },
    addAnggota: async function (data) {
      var id = genId('ANG');
      var row = Object.assign({ ID_Anggota: id, Status_Hidup: 'Hidup' }, data);
      await insertRow('anggota', row);
      return ok({ id: id }, 'Anggota keluarga berhasil ditambahkan');
    },
    updateAnggota: async function (id, data) {
      await updateRow('anggota', 'ID_Anggota', id, data);
      return ok({ id: id }, 'Anggota keluarga berhasil diperbarui');
    },
    deleteAnggota: async function (id) {
      await deleteRow('anggota', 'ID_Anggota', id);
      return ok(null, 'Anggota keluarga berhasil dihapus');
    },

    // 6. Pengurus
    getAllPengurus: async function () {
      var [peng, kk] = await Promise.all([selectAll('pengurus'), selectAll('warga')]);
      var kkMap = {};
      kk.forEach(function (w) { kkMap[w.ID_KK] = w; });
      peng.forEach(function (p) {
        var k = kkMap[p.ID_KK];
        p.Nama_Warga = k ? k.Nama_Kepala : '';
        p.No_Rumah = p.No_Rumah || (k ? k.No_Rumah : '');
        p.Alamat = p.Alamat || (k ? k.Alamat : '');
      });
      return ok(peng);
    },
    addPengurus: async function (data) {
      var id = genId('PNG');
      await insertRow('pengurus', Object.assign({ ID_Pengurus: id }, data));
      return ok({ id: id }, 'Pengurus berhasil ditambahkan');
    },
    updatePengurus: async function (id, data) {
      await updateRow('pengurus', 'ID_Pengurus', id, data);
      return ok({ id: id }, 'Pengurus berhasil diperbarui');
    },
    deletePengurus: async function (id) {
      await deleteRow('pengurus', 'ID_Pengurus', id);
      return ok(null, 'Pengurus berhasil dihapus');
    },
    getWargaDanAnggotaList: async function () {
      var [kk, angg] = await Promise.all([selectAll('warga'), selectAll('anggota')]);
      var res = [];
      kk.forEach(function (w) {
        res.push({ id: w.ID_KK, id_kk: w.ID_KK, nama: w.Nama_Kepala, tipe: 'Kepala Keluarga', no_rumah: w.No_Rumah, no_telp: w.No_Telp, alamat: w.Alamat });
      });
      angg.forEach(function (a) {
        res.push({ id: a.ID_Anggota, id_kk: a.ID_KK, nama: a.Nama, tipe: 'Anggota Keluarga', no_telp: a.No_Telp });
      });
      return ok(res);
    },
    getDaftarJabatanPengurus: async function () {
      var res = await sb.from('pengaturan').select('Nilai').eq('Kunci', 'list_jabatan_pengurus').maybeSingle();
      var list = ['Ketua RT', 'Wakil Ketua RT', 'Sekretaris', 'Bendahara', 'Seksi Keamanan', 'Seksi Kebersihan', 'Seksi Sosial', 'Seksi Pemuda / Karang Taruna', 'Seksi Rohani', 'Seksi Tabungan', 'Humas', 'Lainnya'];
      if (res.data && res.data.Nilai) {
        try { list = JSON.parse(res.data.Nilai); } catch (e) {}
      }
      return ok(list);
    },
    simpanDaftarJabatanPengurus: async function (list) {
      await sb.from('pengaturan').upsert([{ Kunci: 'list_jabatan_pengurus', Nilai: JSON.stringify(list), Tgl_Update: nowStr() }], { onConflict: 'Kunci' });
      return ok(list, 'Daftar jabatan berhasil disimpan');
    },

    // 7. Inventaris, Pembelian, Peminjaman
    getAllInventaris: async function () {
      var [inv, pjm] = await Promise.all([selectAll('inventaris'), selectAll('peminjaman')]);
      inv.forEach(function (b) {
        var aktif = pjm.filter(function (p) { return p.ID_Barang === b.ID_Barang && p.Status === 'Dipinjam'; });
        var dipinjam = aktif.reduce(function (s, p) { return s + Number(p.Jumlah || 0); }, 0);
        b.Dipinjam = dipinjam;
        b.Tersedia = Math.max(0, Number(b.Jumlah_Baik || b.Jumlah || 0) - dipinjam);
        b.daftar_peminjam_aktif = aktif;
      });
      return ok(inv);
    },
    addInventaris: async function (d) { var id = genId('INV'); await insertRow('inventaris', Object.assign({ ID_Barang: id }, d)); return ok({ id: id }, 'Barang ditambahkan'); },
    updateInventaris: async function (id, d) { await updateRow('inventaris', 'ID_Barang', id, d); return ok({ id: id }, 'Barang diperbarui'); },
    deleteInventaris: async function (id) { await deleteRow('inventaris', 'ID_Barang', id); return ok(null, 'Barang dihapus'); },
    getAllPembelianInventaris: async function () { return ok(await selectAll('pembelian_inventaris')); },
    getAllPeminjaman: async function () {
      var [pjm, kk] = await Promise.all([selectAll('peminjaman'), selectAll('warga')]);
      var kkMap = {};
      kk.forEach(function (w) { kkMap[w.ID_KK] = w.No_Rumah || ''; });
      pjm.forEach(function (p) {
        if (p.Tipe_Peminjam === 'Warga RT' && p.ID_KK && kkMap[p.ID_KK]) p.No_Rumah_Warga = kkMap[p.ID_KK];
      });
      return ok(pjm);
    },
    addPeminjaman: async function (d) { var id = genId('PJM'); await insertRow('peminjaman', Object.assign({ ID_Pinjam: id, Status: 'Dipinjam' }, d)); return ok({ id: id }, 'Peminjaman dicatat'); },
    kembalikanBarang: async function (id, tgl, bayarKas, ket) {
      await updateRow('peminjaman', 'ID_Pinjam', id, { Status: 'Kembali', Tgl_Kembali_Actual: tgl || todayStr(), Bayar_Kas: Number(bayarKas || 0), Keterangan: ket || '' });
      return ok(null, 'Barang telah dikembalikan');
    },

    // 8. Kas RT
    getAllKas: async function (filter) {
      filter = filter || {};
      var rows = await selectAll('kas');
      function parseTglKas(raw) {
        if (!raw) return null;
        var s = String(raw).trim();
        var p = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
        if (p) return new Date(parseInt(p[3], 10), parseInt(p[2], 10) - 1, parseInt(p[1], 10));
        var d = new Date(s);
        return isNaN(d.getTime()) ? null : d;
      }
      if (filter.jenis_kas && filter.jenis_kas !== 'Semua' && filter.jenis_kas !== 'overview') {
        rows = rows.filter(function (r) { return r.Jenis_Kas === filter.jenis_kas; });
      }
      if (filter.jenis_transaksi && filter.jenis_transaksi !== 'Semua') {
        rows = rows.filter(function (r) { return r.Jenis_Transaksi === filter.jenis_transaksi; });
      }
      if (filter.bulan && filter.bulan !== 'Semua') {
        rows = rows.filter(function (r) {
          var d = parseTglKas(r.Tanggal);
          return d && (d.getMonth() + 1) === parseInt(filter.bulan, 10);
        });
      }
      if (filter.tahun && filter.tahun !== 'Semua') {
        rows = rows.filter(function (r) {
          var d = parseTglKas(r.Tanggal);
          return d && d.getFullYear() === parseInt(filter.tahun, 10);
        });
      }
      if (filter.search) {
        var q = String(filter.search).toLowerCase().trim();
        rows = rows.filter(function (r) {
          return String(r.Deskripsi || '').toLowerCase().indexOf(q) !== -1 ||
                 String(r.Kategori || '').toLowerCase().indexOf(q) !== -1 ||
                 String(r.Referensi || '').toLowerCase().indexOf(q) !== -1;
        });
      }
      rows.sort(function (a, b) {
        var da = parseTglKas(a.Tanggal), db = parseTglKas(b.Tanggal);
        var ta = da ? da.getTime() : 0, tb = db ? db.getTime() : 0;
        return ta - tb;
      });
      return ok(rows);
    },
    getKasOverview: async function (filter) {
      filter = filter || {};
      var tahun = filter.tahun ? parseInt(filter.tahun, 10) : new Date().getFullYear();
      var rows = await selectAll('kas');
      var JENIS_KAS = ['Utama', 'Sosial', '17an', 'Inventaris', 'Lain'];
      var BULAN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agt','Sep','Okt','Nov','Des'];
      var saldo = { Utama: 0, Sosial: 0, '17an': 0, Inventaris: 0, Lain: 0, Total: 0 };
      var perBulan = [];
      for (var m = 0; m < 12; m++) perBulan.push({ bulan: BULAN[m], bulan_index: m + 1, pemasukan: 0, pengeluaran: 0, saldo: 0 });
      var perKas = {};
      JENIS_KAS.forEach(function (k) { perKas[k] = { pemasukan: 0, pengeluaran: 0, saldo: 0 }; });

      function normJenis(j) {
        var s = String(j || 'Utama').trim();
        if (s === 'Kas Utama' || s === 'Kas RT (Utama)') return 'Utama';
        if (s === 'Kas Sosial') return 'Sosial';
        if (s === 'Kas 17-an' || s === 'Kas 17an') return '17an';
        if (s === 'Kas Inventaris') return 'Inventaris';
        if (s === 'Kas Lain' || s === 'Kas Lain-lain') return 'Lain';
        return JENIS_KAS.indexOf(s) !== -1 ? s : 'Utama';
      }
      function parseD(raw) {
        if (!raw) return null;
        var p = String(raw).trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
        if (p) return new Date(parseInt(p[3], 10), parseInt(p[2], 10) - 1, parseInt(p[1], 10));
        var d = new Date(raw);
        return isNaN(d.getTime()) ? null : d;
      }

      rows.forEach(function (r) {
        if (r.Status === 'Dibatalkan') return;
        var jenis = normJenis(r.Jenis_Kas);
        var jml = Number(r.Jumlah || 0);
        var tipe = r.Jenis_Transaksi;
        var isIn = (tipe === 'Pemasukan' || tipe === 'Masuk');
        var isOut = (tipe === 'Pengeluaran' || tipe === 'Keluar');

        if (isIn) saldo[jenis] += jml;
        else if (isOut) saldo[jenis] -= jml;

        var d = parseD(r.Tanggal);
        if (d && d.getFullYear() === tahun) {
          var bln = d.getMonth();
          if (isIn) {
            perBulan[bln].pemasukan += jml; perBulan[bln].saldo += jml;
            perKas[jenis].pemasukan += jml; perKas[jenis].saldo += jml;
          } else if (isOut) {
            perBulan[bln].pengeluaran += jml; perBulan[bln].saldo -= jml;
            perKas[jenis].pengeluaran += jml; perKas[jenis].saldo -= jml;
          }
        }
      });
      JENIS_KAS.forEach(function (k) { saldo.Total += saldo[k]; });
      return ok({ saldo: saldo, per_bulan: perBulan, per_kas: perKas, tahun: tahun }, 'Overview kas berhasil dimuat');
    },
    addKas: async function (d) {
      var u = getSessionUser();
      var id = genId('KAS');
      await insertRow('kas', Object.assign({ ID_Kas: id, Status: 'Aktif', Petugas: (u && u.nama) || 'Admin' }, d));
      return ok({ id: id }, 'Transaksi kas dicatat');
    },
    batalkanKas: async function (id, alasan) {
      await updateRow('kas', 'ID_Kas', id, { Status: 'Dibatalkan', Alasan_Batal: alasan || '' });
      return ok(null, 'Transaksi kas dibatalkan');
    },

    // 8C. Laporan Terpadu
    getLaporanKas: async function (filter) {
      filter = filter || {};
      var tahun = filter.tahun ? parseInt(filter.tahun, 10) : new Date().getFullYear();
      var rows = (await selectAll('kas')).filter(function (r) { return r.Status !== 'Dibatalkan'; });
      var BULAN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
      var subKas = { Utama: 0, Sosial: 0, '17an': 0, Inventaris: 0, Lain: 0 };
      var bulanMap = {};
      var yearsSet = {};
      yearsSet[tahun] = true;
      for (var b = 1; b <= 12; b++) bulanMap[b] = { bulan: BULAN[b - 1], pemasukan: 0, pengeluaran: 0 };

      function normJ(j) {
        var s = String(j || 'Utama').trim();
        if (s.indexOf('Sosial') !== -1) return 'Sosial';
        if (s.indexOf('17') !== -1) return '17an';
        if (s.indexOf('Inventaris') !== -1) return 'Inventaris';
        if (s.indexOf('Lain') !== -1) return 'Lain';
        return 'Utama';
      }
      function parseD(raw) {
        if (!raw) return null;
        var p = String(raw).trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
        if (p) return new Date(parseInt(p[3], 10), parseInt(p[2], 10) - 1, parseInt(p[1], 10));
        var d = new Date(raw);
        return isNaN(d.getTime()) ? null : d;
      }

      var totMasuk = 0, totKeluar = 0;
      rows.forEach(function (k) {
        var sub = normJ(k.Jenis_Kas);
        var jml = Number(k.Jumlah || 0);
        var isIn = (k.Jenis_Transaksi === 'Pemasukan' || k.Jenis_Transaksi === 'Masuk');
        var isOut = (k.Jenis_Transaksi === 'Pengeluaran' || k.Jenis_Transaksi === 'Keluar');
        if (isIn) subKas[sub] += jml;
        else if (isOut) subKas[sub] -= jml;

        var d = parseD(k.Tanggal);
        if (d) {
          yearsSet[d.getFullYear()] = true;
          if (d.getFullYear() === tahun) {
            var bln = d.getMonth() + 1;
            if (isIn) { bulanMap[bln].pemasukan += jml; totMasuk += jml; }
            else if (isOut) { bulanMap[bln].pengeluaran += jml; totKeluar += jml; }
          }
        }
      });

      var kum = 0, rekapBulan = [];
      for (var bb = 1; bb <= 12; bb++) {
        kum += (bulanMap[bb].pemasukan - bulanMap[bb].pengeluaran);
        rekapBulan.push({ bulan: bulanMap[bb].bulan, nomor: bb, pemasukan: bulanMap[bb].pemasukan, pengeluaran: bulanMap[bb].pengeluaran, saldo: kum });
      }
      var saldoAkhir = Object.keys(subKas).reduce(function (s, k) { return s + subKas[k]; }, 0);
      var availableYears = Object.keys(yearsSet).map(Number).sort(function (a, b) { return b - a; });
      return ok({
        tahun: tahun, totalPemasukan: totMasuk, totalPengeluaran: totKeluar,
        saldoTahun: totMasuk - totKeluar, saldoAkhir: saldoAkhir,
        subKas: subKas, rekapBulan: rekapBulan, availableYears: availableYears
      });
    },
    getLaporanWarga: async function () {
      var [kk, angg] = await Promise.all([selectAll('warga'), selectAll('anggota')]);
      var distPek = {}, distSt = {};
      kk.forEach(function (w) {
        var st = w.Status || 'Aktif';
        distSt[st] = (distSt[st] || 0) + 1;
        var pk = w.Pekerjaan || 'Lainnya';
        distPek[pk] = (distPek[pk] || 0) + 1;
      });
      return ok({
        totalKK: kk.length,
        totalKKAktif: kk.filter(function (w) { return (w.Status || 'Aktif') === 'Aktif'; }).length,
        totalKKPindah: kk.filter(function (w) { return w.Status && w.Status !== 'Aktif'; }).length,
        totalAnggota: angg.length,
        distribusiPekerjaan: distPek,
        distribusiStatus: distSt
      });
    },
    getLaporanIuran: async function () {
      var [rows, warga] = await Promise.all([selectAll('iuran'), selectAll('warga')]);
      var wMap = {};
      warga.forEach(function (w) { wMap[w.ID_KK] = w; if (w.No_KK) wMap[w.No_KK] = w; });
      var totTerkumpul = 0, totTunggakan = 0, byKK = {};
      rows.forEach(function (r) {
        totTerkumpul += Number(r.Total_Dibayar || 0);
        if (r.Status === 'Dispensasi') return;
        var sisa = Math.max(0, Number(r.Total_Iuran || 0) - Number(r.Total_Dibayar || 0));
        if (sisa > 0) {
          totTunggakan += sisa;
          var key = r.ID_KK || r.Nomor_KK || r.Nama_Warga;
          if (!byKK[key]) {
            var wObj = wMap[r.ID_KK] || wMap[r.Nomor_KK];
            byKK[key] = {
              id_kk: r.ID_KK || r.Nomor_KK || '-',
              nama_warga: r.Nama_Warga || (wObj && wObj.Nama_Kepala) || '-',
              jumlah_periode: 0,
              daftar_periode: [],
              total_tunggakan: 0
            };
          }
          byKK[key].jumlah_periode++;
          byKK[key].total_tunggakan += sisa;
          byKK[key].daftar_periode.push({
            periode: r.Periode,
            status: Number(r.Total_Dibayar || 0) > 0 ? 'Cicilan' : 'Belum Bayar'
          });
        }
      });
      var tunggakanList = Object.keys(byKK).map(function (k) { return byKK[k]; });
      return ok({
        totalTerkumpul: totTerkumpul,
        totalTunggakan: totTunggakan,
        wargaMenunggak: tunggakanList.length,
        tunggakan: tunggakanList
      });
    },
    getLaporanTabungan: async function () {
      var [reks, txs] = await Promise.all([selectAll('rekening_tabungan'), selectAll('tabungan')]);
      var mapRek = {};
      reks.forEach(function (r) {
        mapRek[r.ID_Rekening] = { NamaWarga: r.Nama_Warga, ID_KK: r.Nomor_KK || r.ID_KK || r.ID_Rekening, totalSetor: 0, totalTarik: 0, saldo: 0 };
      });
      txs.forEach(function (t) {
        if (t.Status === 'Dibatalkan') return;
        if (!mapRek[t.ID_Rekening]) mapRek[t.ID_Rekening] = { NamaWarga: t.Nama_Warga || '-', ID_KK: t.Nomor_KK || '-', totalSetor: 0, totalTarik: 0, saldo: 0 };
        var jml = Number(t.Jumlah || 0);
        if (t.Jenis_Transaksi === 'Setor') { mapRek[t.ID_Rekening].totalSetor += jml; mapRek[t.ID_Rekening].saldo += jml; }
        else { mapRek[t.ID_Rekening].totalTarik += jml; mapRek[t.ID_Rekening].saldo -= jml; }
      });
      var list = Object.keys(mapRek).map(function (k) { return mapRek[k]; });
      var totalSaldo = list.reduce(function (s, x) { return s + x.saldo; }, 0);
      return ok({
        totalSaldo: totalSaldo,
        rataRata: list.length ? Math.round(totalSaldo / list.length) : 0,
        jumlahRekening: list.length,
        daftarTabungan: list
      });
    },
    getLaporanInventaris: async function () {
      var [inv, pjm] = await Promise.all([selectAll('inventaris'), selectAll('peminjaman')]);
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var aktif = 0, overdue = 0;
      pjm.forEach(function (p) {
        if (p.Status === 'Dipinjam') {
          aktif += Number(p.Jumlah || 0);
          if (p.Tgl_Kembali_Rencana && new Date(p.Tgl_Kembali_Rencana) < today) overdue += Number(p.Jumlah || 0);
        }
      });
      return ok({
        totalJenis: inv.length,
        totalNilai: inv.reduce(function (s, b) { return s + (Number(b.Jumlah || 0) * Number(b.Harga_Beli || 0)); }, 0),
        peminjamanAktif: aktif,
        peminjamanOverdue: overdue,
        daftarBarang: inv
      });
    },
    getLaporanBulanan: async function (bln, thn) {
      var targetPer = String(bln).padStart(2, '0') + '-' + thn;
      var [kas, iur, srt, pgm, rpt] = await Promise.all([
        selectAll('kas'), selectAll('iuran'), selectAll('surat'), selectAll('pengumuman'), selectAll('notulen_rapat')
      ]);
      function matchBlnThn(tgl) {
        if (!tgl) return false;
        var d = new Date(tgl);
        return !isNaN(d.getTime()) && (d.getMonth() + 1) === Number(bln) && d.getFullYear() === Number(thn);
      }
      var kasBln = kas.filter(function (k) { return k.Status !== 'Dibatalkan' && matchBlnThn(k.Tanggal); });
      var pem = 0, peng = 0;
      kasBln.forEach(function (k) {
        if (k.Jenis_Transaksi === 'Pemasukan' || k.Jenis_Transaksi === 'Masuk') pem += Number(k.Jumlah || 0);
        else peng += Number(k.Jumlah || 0);
      });
      var iurTerkumpul = iur.filter(function (i) { return i.Periode === targetPer; }).reduce(function (s, i) { return s + Number(i.Total_Dibayar || 0); }, 0);
      return ok({
        iuran: { total_terkumpul: iurTerkumpul },
        kas: { pemasukan: pem, pengeluaran: peng, surplus: pem - peng, transaksi: kasBln },
        surat_diterbitkan: srt.filter(function (s) { return matchBlnThn(s.Tgl_Buat); }).length,
        pengumuman_dibuat: pgm.filter(function (p) { return matchBlnThn(p.Tgl_Buat); }).length,
        rapat_diadakan: rpt.filter(function (r) { return matchBlnThn(r.Tanggal); }).length
      });
    },

    // 8B. Iuran RT
    getIuranBulanan: async function (periode) {
      function normPer(p) {
        if (!p) {
          var d = new Date();
          return String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear();
        }
        var m = String(p).trim().match(/^(\d{1,2})[-/](\d{4})$/);
        if (m) return m[1].padStart(2, '0') + '-' + m[2];
        return String(p).trim();
      }
      function prevPer(p) {
        var parts = normPer(p).split('-');
        var m = parseInt(parts[0], 10), y = parseInt(parts[1], 10);
        if (m === 1) { m = 12; y -= 1; } else { m -= 1; }
        return String(m).padStart(2, '0') + '-' + y;
      }

      periode = normPer(periode);
      var [wargaAll, iuranAll, txAll, cfgMap] = await Promise.all([
        selectAll('warga', 'No_Urut', true),
        selectAll('iuran'),
        selectAll('transaksi_iuran'),
        loadConfigMap()
      ]);

      // Cari tarif bulan ini atau warisi dari bulan sebelumnya (maks 24 bulan ke belakang)
      var tarifInfo = null;
      var rawCur = cfgMap['TARIF_IURAN_' + periode];
      if (rawCur) { try { tarifInfo = JSON.parse(rawCur); tarifInfo.is_default_from_prev = false; } catch (e) {} }
      if (!tarifInfo) {
        var chk = periode;
        for (var s = 0; s < 24; s++) {
          chk = prevPer(chk);
          if (cfgMap['TARIF_IURAN_' + chk]) {
            try {
              tarifInfo = JSON.parse(cfgMap['TARIF_IURAN_' + chk]);
              tarifInfo.is_default_from_prev = true;
              tarifInfo.source_periode = chk;
              break;
            } catch (e) {}
          }
        }
      }
      if (!tarifInfo) {
        tarifInfo = {
          pos_rt: Number(cfgMap.iuran_pos_rt || 25000),
          pos_sosial: Number(cfgMap.iuran_pos_sosial || 10000),
          pos_17an: Number(cfgMap.iuran_pos_17an || 10000),
          pos_lain: Number(cfgMap.iuran_pos_lain || 5000),
          tarif_khusus: {},
          is_default_from_prev: false
        };
      }
      tarifInfo.tarif_khusus = tarifInfo.tarif_khusus || {};

      // Sinkronkan tarif_khusus dari baris aktual bulan sebelumnya jika belum ada di config
      var immPrev = prevPer(periode);
      var prevRows = iuranAll.filter(function (r) { return normPer(r.Periode) === immPrev; });
      prevRows.forEach(function (r) {
        if (r.Status === 'Dispensasi') return;
        var kKK = r.ID_KK || r.Nomor_KK;
        if (!kKK) return;
        if (Number(r.Pos_RT || 0) !== Number(tarifInfo.pos_rt || 0) ||
            Number(r.Pos_Sosial || 0) !== Number(tarifInfo.pos_sosial || 0) ||
            Number(r.Pos_17an || 0) !== Number(tarifInfo.pos_17an || 0) ||
            Number(r.Pos_Lain || 0) !== Number(tarifInfo.pos_lain || 0)) {
          tarifInfo.tarif_khusus[kKK] = {
            pos_rt: Number(r.Pos_RT || 0),
            pos_sosial: Number(r.Pos_Sosial || 0),
            pos_17an: Number(r.Pos_17an || 0),
            pos_lain: Number(r.Pos_Lain || 0)
          };
        }
      });

      var aktifWarga = wargaAll.filter(function (w) {
        var st = String(w.Status || 'Aktif').toLowerCase();
        return st !== 'pindah' && st !== 'meninggal' && st !== 'keluar' && st !== 'nonaktif';
      });
      var wargaMeta = {};
      aktifWarga.forEach(function (w) { wargaMeta[w.ID_KK] = w; if (w.No_KK) wargaMeta[w.No_KK] = w; });

      var existing = iuranAll.filter(function (r) { return normPer(r.Periode) === periode; });
      var hasTagihan = existing.length > 0;

      var formattedList = [];
      var totalLunas = 0, totalBelumBayar = 0, totalTunggakan = 0, totalDispensasi = 0;
      var totalTagihan = 0, totalTerbayar = 0;
      var isAllPosted = hasTagihan && existing.every(function (r) { return r.Status_Posting === 'Diposting'; });

      function mapRow(row, kkObj) {
        var posRT = Number(row.Pos_RT || 0), posSos = Number(row.Pos_Sosial || 0), pos17 = Number(row.Pos_17an || 0), posLain = Number(row.Pos_Lain || 0);
        var bRT = Number(row.Bayar_RT || 0), bSos = Number(row.Bayar_Sosial || 0), b17 = Number(row.Bayar_17an || 0), bLain = Number(row.Bayar_Lain || 0);
        var totTarif = posRT + posSos + pos17 + posLain;
        var totBayar = bRT + bSos + b17 + bLain;
        var sRT = Math.max(0, posRT - bRT), sSos = Math.max(0, posSos - bSos), s17 = Math.max(0, pos17 - b17), sLain = Math.max(0, posLain - bLain);
        var totSisa = sRT + sSos + s17 + sLain;
        var rincian = [];
        if (sRT > 0) rincian.push('Kas RT: Rp ' + sRT.toLocaleString('id-ID'));
        if (sSos > 0) rincian.push('Sosial: Rp ' + sSos.toLocaleString('id-ID'));
        if (s17 > 0) rincian.push('17-an: Rp ' + s17.toLocaleString('id-ID'));
        if (sLain > 0) rincian.push('Lain: Rp ' + sLain.toLocaleString('id-ID'));

        var st = row.Status || (totSisa <= 0 ? 'Lunas' : (totBayar === 0 ? 'Belum Bayar' : 'Tunggakan'));
        if (st === 'Dispensasi') totalDispensasi++;
        else if (st === 'Lunas' || totSisa <= 0) { st = 'Lunas'; totalLunas++; }
        else if (totBayar === 0) { st = 'Belum Bayar'; totalBelumBayar++; }
        else { st = 'Tunggakan'; totalTunggakan++; }

        totalTagihan += totTarif;
        totalTerbayar += totBayar;

        return {
          id_iuran: row.ID_Iuran || '',
          id_kk: row.ID_KK || row.Nomor_KK || (kkObj && kkObj.ID_KK) || '',
          nama_kk: row.Nama_Warga || (kkObj && kkObj.Nama_Kepala) || '-',
          no_rumah: (kkObj && kkObj.No_Rumah) || '-',
          tipe_iuran: (kkObj && kkObj.Bebas_Iuran) || 'Tidak',
          periode: periode,
          pos_rt: posRT, pos_sosial: posSos, pos_17an: pos17, pos_lain: posLain,
          bayar_rt: bRT, bayar_sosial: bSos, bayar_17an: b17, bayar_lain: bLain,
          sisa_rt: sRT, sisa_sosial: sSos, sisa_17an: s17, sisa_lain: sLain,
          total_tarif: totTarif, total_dibayar: totBayar, total_sisa: totSisa,
          rincian_tunggakan: rincian,
          tgl_bayar: row.Tanggal_Bayar || '',
          metode_bayar: row.Metode_Bayar || '',
          status: st,
          status_posting: row.Status_Posting || 'Belum Diposting',
          petugas: row.Petugas || '',
          keterangan: row.Keterangan || ''
        };
      }

      if (hasTagihan) {
        formattedList = existing.map(function (r) {
          return mapRow(r, wargaMeta[r.ID_KK] || wargaMeta[r.Nomor_KK]);
        });
      } else {
        formattedList = aktifWarga.map(function (kk) {
          var isBebas = (kk.Bebas_Iuran === 'Ya');
          var pRT = isBebas ? 0 : Number(tarifInfo.pos_rt || 0);
          var pSos = isBebas ? 0 : Number(tarifInfo.pos_sosial || 0);
          var p17 = isBebas ? 0 : Number(tarifInfo.pos_17an || 0);
          var pLain = isBebas ? 0 : Number(tarifInfo.pos_lain || 0);
          if (!isBebas && tarifInfo.tarif_khusus) {
            var tk = tarifInfo.tarif_khusus[kk.ID_KK] || (kk.No_KK ? tarifInfo.tarif_khusus[kk.No_KK] : null);
            if (tk) {
              if (tk.pos_rt !== undefined) pRT = Number(tk.pos_rt);
              if (tk.pos_sosial !== undefined) pSos = Number(tk.pos_sosial);
              if (tk.pos_17an !== undefined) p17 = Number(tk.pos_17an);
              if (tk.pos_lain !== undefined) pLain = Number(tk.pos_lain);
            }
          }
          return mapRow({
            ID_Iuran: '', ID_KK: kk.ID_KK, Nomor_KK: kk.No_KK || kk.ID_KK, Nama_Warga: kk.Nama_Kepala,
            Pos_RT: pRT, Pos_Sosial: pSos, Pos_17an: p17, Pos_Lain: pLain,
            Bayar_RT: 0, Bayar_Sosial: 0, Bayar_17an: 0, Bayar_Lain: 0,
            Status: isBebas ? 'Dispensasi' : 'Belum Bayar', Status_Posting: 'Belum Diposting'
          }, kk);
        });
      }

      formattedList.sort(function (a, b) { return String(a.nama_kk || '').localeCompare(String(b.nama_kk || '')); });

      return ok({
        periode: periode,
        data: formattedList,
        has_tagihan: hasTagihan,
        warga_list: aktifWarga,
        is_posted: isAllPosted,
        tarif_info: tarifInfo,
        summary: {
          total_kk: formattedList.length,
          total_lunas: totalLunas,
          total_belum_bayar: totalBelumBayar,
          total_tunggakan: totalTunggakan,
          total_dispensasi: totalDispensasi,
          total_tagihan: totalTagihan,
          total_terbayar: totalTerbayar
        }
      });
    },

    saveTarifBulan: async function (periode, tarifStandard, tarifKhususObj) {
      var payload = {
        pos_rt: Number(tarifStandard.pos_rt || 0),
        pos_sosial: Number(tarifStandard.pos_sosial || 0),
        pos_17an: Number(tarifStandard.pos_17an || 0),
        pos_lain: Number(tarifStandard.pos_lain || 0),
        tarif_khusus: tarifKhususObj || {}
      };
      await sb.from('pengaturan').upsert([{ Kunci: 'TARIF_IURAN_' + periode, Nilai: JSON.stringify(payload), Tgl_Update: nowStr() }], { onConflict: 'Kunci' });

      var [wargaAll, iuranAll] = await Promise.all([selectAll('warga'), selectAll('iuran')]);
      var aktifWarga = wargaAll.filter(function (w) {
        var st = String(w.Status || 'Aktif').toLowerCase();
        return st !== 'pindah' && st !== 'meninggal' && st !== 'keluar' && st !== 'nonaktif';
      });
      var existing = iuranAll.filter(function (r) { return r.Periode === periode; });
      if (existing.some(function (r) { return r.Status_Posting === 'Diposting'; })) {
        return fail('Iuran periode ' + periode + ' sudah diposting dan terkunci.');
      }

      var existMap = {};
      existing.forEach(function (r) { if (r.ID_KK) existMap[r.ID_KK] = r; if (r.Nomor_KK) existMap[r.Nomor_KK] = r; });

      var parts = String(periode).split('-');
      for (var i = 0; i < aktifWarga.length; i++) {
        var w = aktifWarga[i];
        var isBebas = (w.Bebas_Iuran === 'Ya');
        var pRT = isBebas ? 0 : payload.pos_rt;
        var pSos = isBebas ? 0 : payload.pos_sosial;
        var p17 = isBebas ? 0 : payload.pos_17an;
        var pLain = isBebas ? 0 : payload.pos_lain;
        if (!isBebas && payload.tarif_khusus) {
          var tk = payload.tarif_khusus[w.ID_KK] || (w.No_KK ? payload.tarif_khusus[w.No_KK] : null);
          if (tk) {
            if (tk.pos_rt !== undefined) pRT = Number(tk.pos_rt);
            if (tk.pos_sosial !== undefined) pSos = Number(tk.pos_sosial);
            if (tk.pos_17an !== undefined) p17 = Number(tk.pos_17an);
            if (tk.pos_lain !== undefined) pLain = Number(tk.pos_lain);
          }
        }
        var tot = pRT + pSos + p17 + pLain;
        var ex = existMap[w.ID_KK] || (w.No_KK ? existMap[w.No_KK] : null);
        if (ex) {
          var dibayar = Number(ex.Total_Dibayar || 0);
          var st = isBebas ? 'Dispensasi' : ((dibayar >= tot && tot > 0) ? 'Lunas' : (dibayar === 0 ? 'Belum Bayar' : 'Tunggakan'));
          await updateRow('iuran', 'ID_Iuran', ex.ID_Iuran, {
            Pos_RT: pRT, Pos_Sosial: pSos, Pos_17an: p17, Pos_Lain: pLain, Total_Iuran: tot, Status: st
          });
        } else {
          await insertRow('iuran', {
            ID_Iuran: genId('IUR'), Nomor_KK: w.No_KK || w.ID_KK, ID_KK: w.ID_KK, Nama_Warga: w.Nama_Kepala,
            Periode: periode, Periode_Bulan: parts[0] || '', Tahun: parts[1] || '',
            Pos_RT: pRT, Pos_Sosial: pSos, Pos_17an: p17, Pos_Lain: pLain,
            Bayar_RT: 0, Bayar_Sosial: 0, Bayar_17an: 0, Bayar_Lain: 0,
            Total_Iuran: tot, Total_Dibayar: 0, Status: isBebas ? 'Dispensasi' : 'Belum Bayar', Status_Posting: 'Belum Diposting'
          });
        }
      }
      return ok({ tarif: payload }, 'Pengaturan tarif berhasil disimpan dan diterapkan');
    },

    getSaldoTabunganWarga: async function (idKK) {
      var [reks, txs] = await Promise.all([selectAll('rekening_tabungan'), selectAll('tabungan')]);
      var rek = reks.find(function (r) { return r.ID_KK === idKK || r.Nomor_KK === idKK; });
      if (!rek) return ok({ has_rekening: false, saldo: 0 });
      var saldo = 0;
      txs.filter(function (t) { return t.ID_Rekening === rek.ID_Rekening && t.Status !== 'Dibatalkan'; }).forEach(function (t) {
        saldo += (t.Jenis_Transaksi === 'Setor' ? 1 : -1) * Number(t.Jumlah || 0);
      });
      return ok({ has_rekening: true, id_rekening: rek.ID_Rekening, saldo: saldo });
    },

    bayarIuranWarga: async function (payload) {
      var u = getSessionUser();
      var petugas = (u && u.nama) || 'Admin';
      var periode = payload.periode;
      var row = null;
      if (payload.id_iuran) {
        var r1 = await sb.from('iuran').select('*').eq('ID_Iuran', payload.id_iuran).maybeSingle();
        if (r1.data) row = r1.data;
      }
      if (!row && payload.id_kk) {
        var all = await selectAll('iuran');
        row = all.find(function (x) { return (x.ID_KK === payload.id_kk || x.Nomor_KK === payload.id_kk) && x.Periode === periode; });
      }
      if (!row) {
        var wRes = await sb.from('warga').select('*').eq('ID_KK', payload.id_kk).maybeSingle();
        var w = wRes.data || {};
        var parts = String(periode || '').split('-');
        row = await insertRow('iuran', {
          ID_Iuran: genId('IUR'), Nomor_KK: w.No_KK || payload.id_kk, ID_KK: payload.id_kk, Nama_Warga: w.Nama_Kepala || payload.nama_kk || 'Warga',
          Periode: periode, Periode_Bulan: parts[0] || '', Tahun: parts[1] || '',
          Pos_RT: Number(payload.bayar_rt || 0), Pos_Sosial: Number(payload.bayar_sosial || 0), Pos_17an: Number(payload.bayar_17an || 0), Pos_Lain: Number(payload.bayar_lain || 0),
          Bayar_RT: 0, Bayar_Sosial: 0, Bayar_17an: 0, Bayar_Lain: 0, Total_Iuran: Number(payload.bayar_rt || 0) + Number(payload.bayar_sosial || 0) + Number(payload.bayar_17an || 0) + Number(payload.bayar_lain || 0),
          Total_Dibayar: 0, Status: 'Belum Bayar', Status_Posting: 'Belum Diposting'
        });
      }

      var bRT = payload.is_tunggakan ? Number(row.Bayar_RT || 0) + Number(payload.bayar_rt || 0) : Number(payload.bayar_rt || 0);
      var bSos = payload.is_tunggakan ? Number(row.Bayar_Sosial || 0) + Number(payload.bayar_sosial || 0) : Number(payload.bayar_sosial || 0);
      var b17 = payload.is_tunggakan ? Number(row.Bayar_17an || 0) + Number(payload.bayar_17an || 0) : Number(payload.bayar_17an || 0);
      var bLain = payload.is_tunggakan ? Number(row.Bayar_Lain || 0) + Number(payload.bayar_lain || 0) : Number(payload.bayar_lain || 0);
      var totBayar = bRT + bSos + b17 + bLain;
      var totTarif = Number(row.Pos_RT || 0) + Number(row.Pos_Sosial || 0) + Number(row.Pos_17an || 0) + Number(row.Pos_Lain || 0);
      var st = (totBayar >= totTarif && totTarif > 0) ? 'Lunas' : (totBayar === 0 ? 'Belum Bayar' : 'Tunggakan');

      await updateRow('iuran', 'ID_Iuran', row.ID_Iuran, {
        Bayar_RT: bRT, Bayar_Sosial: bSos, Bayar_17an: b17, Bayar_Lain: bLain,
        Total_Dibayar: totBayar, Tanggal_Bayar: payload.tgl_bayar || todayStr(),
        Metode_Bayar: payload.metode_bayar || 'Tunai', Status: st, Petugas: petugas,
        Keterangan: payload.keterangan || row.Keterangan || ''
      });

      await insertRow('transaksi_iuran', {
        ID_Transaksi: genId('TXI'), ID_Iuran: row.ID_Iuran, Nomor_KK: row.Nomor_KK, Nama_Warga: row.Nama_Warga,
        Periode: row.Periode, Tanggal: payload.tgl_bayar || todayStr(),
        Bayar_RT: Number(payload.bayar_rt || 0), Bayar_Sosial: Number(payload.bayar_sosial || 0),
        Bayar_17an: Number(payload.bayar_17an || 0), Bayar_Lain: Number(payload.bayar_lain || 0),
        Total_Bayar: Number(payload.bayar_rt || 0) + Number(payload.bayar_sosial || 0) + Number(payload.bayar_17an || 0) + Number(payload.bayar_lain || 0),
        Metode_Bayar: payload.metode_bayar || 'Tunai', Status_Posting: row.Status_Posting || 'Belum Diposting',
        Petugas: petugas, Keterangan: payload.keterangan || ''
      });

      if (payload.is_tunggakan) {
        var posMap = [
          { val: Number(payload.bayar_rt || 0), kas: 'Kas Utama' },
          { val: Number(payload.bayar_sosial || 0), kas: 'Kas Sosial' },
          { val: Number(payload.bayar_17an || 0), kas: 'Kas 17-an' },
          { val: Number(payload.bayar_lain || 0), kas: 'Kas Lain' }
        ];
        for (var k = 0; k < posMap.length; k++) {
          if (posMap[k].val > 0) {
            await insertRow('kas', {
              ID_Kas: genId('KAS'), Tanggal: payload.tgl_bayar || todayStr(), Jenis_Kas: posMap[k].kas,
              Jenis_Transaksi: 'Masuk', Kategori: 'Tunggakan Iuran',
              Deskripsi: 'Pembayaran Tunggakan Iuran ' + row.Periode + ' a.n. ' + row.Nama_Warga,
              Jumlah: posMap[k].val, Referensi: row.ID_Iuran, Petugas: petugas, Status: 'Aktif'
            });
          }
        }
      }
      return ok(null, 'Pembayaran iuran berhasil dicatat');
    },

    bayarTunggakanPos: async function (idIuran, dataTunggakan) {
      return API.bayarIuranWarga(Object.assign({ id_iuran: idIuran, is_tunggakan: true }, dataTunggakan || {}));
    },

    hapusPembayaranIuran: async function (idIuran) {
      await updateRow('iuran', 'ID_Iuran', idIuran, {
        Bayar_RT: 0, Bayar_Sosial: 0, Bayar_17an: 0, Bayar_Lain: 0, Total_Dibayar: 0,
        Tanggal_Bayar: '', Metode_Bayar: '', Status: 'Belum Bayar'
      });
      return ok(null, 'Pembayaran berhasil dibatalkan');
    },

    postingIuranKeKas: async function (periode) {
      var u = getSessionUser();
      var petugas = (u && u.nama) || 'Admin';
      var rows = (await selectAll('iuran')).filter(function (r) { return r.Periode === periode; });
      var sRT = 0, sSos = 0, s17 = 0, sLain = 0;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        sRT += Number(r.Bayar_RT || 0); sSos += Number(r.Bayar_Sosial || 0);
        s17 += Number(r.Bayar_17an || 0); sLain += Number(r.Bayar_Lain || 0);
        await updateRow('iuran', 'ID_Iuran', r.ID_Iuran, { Status_Posting: 'Diposting' });
      }
      var tgl = todayStr();
      var posts = [
        { v: sRT, k: 'Kas Utama' }, { v: sSos, k: 'Kas Sosial' },
        { v: s17, k: 'Kas 17-an' }, { v: sLain, k: 'Kas Lain' }
      ];
      for (var j = 0; j < posts.length; j++) {
        if (posts[j].v > 0) {
          await insertRow('kas', {
            ID_Kas: genId('KAS'), Tanggal: tgl, Jenis_Kas: posts[j].k, Jenis_Transaksi: 'Masuk',
            Kategori: 'Iuran Bulanan', Deskripsi: 'Posting Iuran Warga Periode ' + periode,
            Jumlah: posts[j].v, Referensi: 'POST-' + periode, Petugas: petugas, Status: 'Aktif'
          });
        }
      }
      return ok(null, 'Iuran periode ' + periode + ' berhasil diposting ke Buku Kas');
    },

    batalPostingIuran: async function (periode) {
      var rows = (await selectAll('iuran')).filter(function (r) { return r.Periode === periode; });
      for (var i = 0; i < rows.length; i++) {
        await updateRow('iuran', 'ID_Iuran', rows[i].ID_Iuran, { Status_Posting: 'Belum Diposting' });
      }
      await sb.from('kas').delete().eq('Referensi', 'POST-' + periode);
      return ok(null, 'Posting iuran periode ' + periode + ' berhasil dibatalkan');
    },

    getRiwayatIuranKK: async function (idKK, filter) {
      filter = filter || {};
      var tahun = String(filter.tahun || new Date().getFullYear());
      var NAMA_BULAN = ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
      var [wargaRes, iuranAll, txAll] = await Promise.all([
        sb.from('warga').select('*').eq('ID_KK', idKK).maybeSingle(),
        selectAll('iuran'), selectAll('transaksi_iuran')
      ]);
      var w = wargaRes.data || {};
      var mapBln = {};
      iuranAll.filter(function (r) { return (r.ID_KK === idKK || r.Nomor_KK === idKK || (w.No_KK && r.Nomor_KK === w.No_KK)) && String(r.Periode || '').endsWith('-' + tahun); })
        .forEach(function (r) { mapBln[parseInt(String(r.Periode).split('-')[0], 10)] = r; });

      var riwayat = [], daftarTunggakan = [], totTag = 0, totBay = 0, totSis = 0;
      for (var m = 1; m <= 12; m++) {
        var r = mapBln[m];
        var per = String(m).padStart(2, '0') + '-' + tahun;
        if (r) {
          var pRT = Number(r.Pos_RT||0), pSos = Number(r.Pos_Sosial||0), p17 = Number(r.Pos_17an||0), pLain = Number(r.Pos_Lain||0);
          var bRT = Number(r.Bayar_RT||0), bSos = Number(r.Bayar_Sosial||0), b17 = Number(r.Bayar_17an||0), bLain = Number(r.Bayar_Lain||0);
          var tt = pRT+pSos+p17+pLain, tb = bRT+bSos+b17+bLain, ss = Math.max(0, tt - tb);
          totTag += tt; totBay += tb; totSis += ss;
          var obj = {
            bulan_index: m, bulan_nama: NAMA_BULAN[m], periode: per, in_filter: true,
            pos_rt: pRT, pos_sosial: pSos, pos_17an: p17, pos_lain: pLain,
            bayar_rt: bRT, bayar_sosial: bSos, bayar_17an: b17, bayar_lain: bLain,
            sisa_rt: Math.max(0, pRT-bRT), sisa_sosial: Math.max(0, pSos-bSos), sisa_17an: Math.max(0, p17-b17), sisa_lain: Math.max(0, pLain-bLain),
            total_tarif: tt, total_bayar: tb, sisa: ss,
            status: r.Status || 'Belum Bayar', status_posting: r.Status_Posting || 'Belum Diposting',
            tgl_bayar: r.Tanggal_Bayar || '', id_iuran: r.ID_Iuran
          };
          riwayat.push(obj);
          if (ss > 0 && obj.status !== 'Dispensasi') {
            var posL = [];
            if (obj.sisa_rt > 0) posL.push('Kas RT: Rp ' + obj.sisa_rt.toLocaleString('id-ID'));
            if (obj.sisa_sosial > 0) posL.push('Sosial: Rp ' + obj.sisa_sosial.toLocaleString('id-ID'));
            if (obj.sisa_17an > 0) posL.push('17-an: Rp ' + obj.sisa_17an.toLocaleString('id-ID'));
            if (obj.sisa_lain > 0) posL.push('Lain: Rp ' + obj.sisa_lain.toLocaleString('id-ID'));
            daftarTunggakan.push(Object.assign({}, obj, { pos_tertunggak: posL, rincian_pos_text: posL.join(', ') }));
          }
        } else {
          riwayat.push({ bulan_index: m, bulan_nama: NAMA_BULAN[m], periode: per, in_filter: true, total_tarif: 0, total_bayar: 0, sisa: 0, status: 'Belum Ada Tagihan', status_posting: '-', id_iuran: '' });
        }
      }
      var txKK = txAll.filter(function (t) { return (t.Nomor_KK === idKK || (w.No_KK && t.Nomor_KK === w.No_KK)); });
      return ok({
        id_kk: idKK, nama_kk: w.Nama_Kepala || '-', no_rumah: w.No_Rumah || '-', tahun: tahun,
        max_bulan_berjalan: new Date().getMonth() + 1,
        riwayat: riwayat, transaksi: txKK, daftar_tunggakan: daftarTunggakan,
        summary: { total_tagihan: totTag, total_bayar: totBay, total_sisa: totSis }
      });
    },

    getLaporanPotongTabungan: async function (periode) {
      var rows = (await selectAll('iuran')).filter(function (r) { return r.Periode === periode && r.Metode_Bayar === 'Potong Saldo Tabungan'; });
      return ok(rows.map(function (r) {
        return { nama_kk: r.Nama_Warga, tgl_bayar: r.Tanggal_Bayar, bayar_rt: r.Bayar_RT, bayar_sosial: r.Bayar_Sosial, bayar_17an: r.Bayar_17an, bayar_lain: r.Bayar_Lain, total_dibayar: r.Total_Dibayar };
      }));
    },

    // 9. Arisan Warga
    getArisanInfo: async function () {
      var [arsRows, anggRows] = await Promise.all([selectAll('arisan'), selectAll('arisan_anggota')]);
      var info = arsRows[0];
      if (!info) {
        var now = new Date();
        info = await insertRow('arisan', {
          ID_Arisan: 'ARS-UTAMA', Bulan_Mulai: String(now.getMonth() + 1), Tahun_Mulai: String(now.getFullYear()),
          Nominal_Per_Putaran: 50000, Status: 'Aktif', Putaran_Ke: 1
        });
      }
      var totDapat = 0, totBelum = 0;
      anggRows.forEach(function (a) {
        var st = String(a.Status_Dapat || a.Status || '').toLowerCase();
        if (st.indexOf('dapat') !== -1 && st !== 'belum mendapat arisan') totDapat++;
        else totBelum++;
      });
      return ok({
        info: info,
        total_peserta: anggRows.length,
        total_dapat: totDapat,
        total_belum_dapat: totBelum,
        is_semua_dapat: (anggRows.length > 0 && totBelum === 0)
      });
    },
    simpanPengaturanArisan: async function (data) {
      await updateRow('arisan', 'ID_Arisan', 'ARS-UTAMA', {
        Bulan_Mulai: String(data.Bulan_Mulai || ''), Tahun_Mulai: String(data.Tahun_Mulai || ''),
        Nominal_Per_Putaran: Number(data.Nominal_Per_Putaran || 50000)
      });
      return ok(null, 'Pengaturan arisan berhasil disimpan');
    },
    resetSiklusArisan: async function (payload) {
      var angg = await selectAll('arisan_anggota');
      for (var i = 0; i < angg.length; i++) {
        await updateRow('arisan_anggota', 'ID_AA', angg[i].ID_AA, { Status_Dapat: 'Belum', Tgl_Dapat: '', Periode_Menang: '' });
      }
      if (payload) await API.simpanPengaturanArisan(payload);
      return ok(null, 'Siklus arisan berhasil direset');
    },
    getWargaList: async function () { return API.getAllKK(); },
    tambahAnggotaArisan: async function (data) {
      var id = genId('AA');
      await insertRow('arisan_anggota', Object.assign({ ID_AA: id, ID_Arisan: 'ARS-UTAMA', Status: 'Aktif', Status_Dapat: 'Belum' }, data));
      return ok({ id: id }, 'Peserta arisan berhasil ditambahkan');
    },
    hapusSlotPeserta: async function (idAA) {
      await deleteRow('arisan_anggota', 'ID_AA', idAA);
      return ok(null, 'Slot peserta berhasil dihapus');
    },
    perbaikiStrukturTabelArisan: async function () { return ok(null, 'Struktur arisan sinkron'); },
    getDaftarPesertaArisan: async function (periode) {
      if (!periode) {
        var now = new Date();
        periode = String(now.getMonth() + 1).padStart(2, '0') + '-' + now.getFullYear();
      }
      var [arsRows, anggRows, setoranRows] = await Promise.all([
        selectAll('arisan'), selectAll('arisan_anggota'), selectAll('arisan_setoran')
      ]);
      var tarif = (arsRows[0] && Number(arsRows[0].Nominal_Per_Putaran)) || 50000;
      var sMap = {};
      setoranRows.forEach(function (s) {
        if (String(s.Periode || '') !== periode) return;
        var st = String(s.Status_Bayar || s.Status || '').toLowerCase();
        if (st === 'batal' || st === 'dibatalkan' || st === 'belum') return;
        if (s.ID_AA) sMap[s.ID_AA] = s;
      });
      var sum = { total_peserta: anggRows.length, total_sudah_bayar: 0, total_belum_bayar: 0, total_sudah_dapat: 0, total_belum_dapat: 0, total_talangan_kas: 0, total_potong_tab: 0, total_uang_masuk: 0 };
      var list = anggRows.map(function (a) {
        var s = sMap[a.ID_AA];
        var sudahBayar = !!s;
        if (sudahBayar) { sum.total_sudah_bayar++; sum.total_uang_masuk += Number(s.Jumlah || tarif); }
        else sum.total_belum_bayar++;
        var stD = String(a.Status_Dapat || '').toLowerCase();
        var sudahDapat = (stD.indexOf('dapat') !== -1 && stD !== 'belum mendapat arisan') || stD === 'sudah';
        if (sudahDapat) sum.total_sudah_dapat++; else sum.total_belum_dapat++;
        return Object.assign({}, a, {
          sudah_bayar: sudahBayar,
          sudah_dapat: sudahDapat,
          id_setoran: s ? s.ID_Setoran : '',
          jumlah_bayar: s ? Number(s.Jumlah || 0) : 0,
          metode_bayar: s ? (s.Metode_Bayar || '') : '',
          tgl_bayar: s ? (s.Tanggal || '') : '',
          status_bayar: sudahBayar ? (s.Status_Bayar || 'Lunas') : 'Belum Bayar'
        });
      });
      return ok({ periode: periode, tarif: tarif, list: list, summary: sum });
    },
    bayarArisanPeserta: async function (payload) {
      var id = genId('SET');
      await insertRow('arisan_setoran', Object.assign({ ID_Setoran: id, ID_Arisan: 'ARS-UTAMA', Status: 'Lunas', Status_Bayar: 'Lunas', Tanggal: payload.Tanggal || todayStr() }, payload));
      return ok({ id: id }, 'Setoran arisan dicatat');
    },
    editPembayaranArisan: async function (payload) {
      await updateRow('arisan_setoran', 'ID_Setoran', payload.ID_Setoran, payload);
      return ok(null, 'Setoran arisan diperbarui');
    },
    batalkanPembayaranArisan: async function (idSetoran) {
      await deleteRow('arisan_setoran', 'ID_Setoran', idSetoran);
      return ok(null, 'Setoran arisan dibatalkan');
    },
    getKandidatRodaPutar: async function () {
      var angg = await selectAll('arisan_anggota');
      return ok(angg.filter(function (a) {
        var st = String(a.Status_Dapat || '').toLowerCase();
        return !(st.indexOf('dapat') !== -1 && st !== 'belum mendapat arisan') && st !== 'sudah';
      }));
    },
    tetapkanPemenangArisan: async function (payload) {
      await updateRow('arisan_anggota', 'ID_AA', payload.id_aa || payload.ID_AA, {
        Status_Dapat: 'Dapat Arisan Tanggal ' + (payload.tgl_dapat || todayStr()),
        Tgl_Dapat: payload.tgl_dapat || todayStr(),
        Periode_Menang: payload.periode || ''
      });
      return ok(null, 'Pemenang arisan berhasil ditetapkan');
    },
    batalkanPemenangArisan: async function (idAA) {
      await updateRow('arisan_anggota', 'ID_AA', idAA, { Status_Dapat: 'Belum', Tgl_Dapat: '', Periode_Menang: '' });
      return ok(null, 'Status pemenang dibatalkan');
    },
    getLaporanArisanTabungan: async function (periode) {
      var rows = (await selectAll('arisan_setoran')).filter(function (s) { return (!periode || s.Periode === periode) && String(s.Metode_Bayar || '').indexOf('Tabungan') !== -1; });
      return ok(rows);
    },
    getLaporanArisanTalanganKas: async function (periode) {
      var rows = (await selectAll('arisan_setoran')).filter(function (s) { return (!periode || s.Periode === periode) && String(s.Metode_Bayar || '').indexOf('Talangan') !== -1; });
      return ok(rows);
    },
    kembalikanTalanganKas: async function (idSetoran) {
      await updateRow('arisan_setoran', 'ID_Setoran', idSetoran, { Status_Bayar: 'Lunas', Tgl_Pelunasan_Kas: todayStr() });
      return ok(null, 'Talangan kas telah dilunasi');
    },

    // 10. Tabungan Warga
    getAllRekeningTabungan: async function () {
      var [reks, txs] = await Promise.all([selectAll('rekening_tabungan'), selectAll('tabungan')]);
      var stats = {};
      txs.forEach(function (t) {
        if (t.Status === 'Dibatalkan') return;
        if (!stats[t.ID_Rekening]) stats[t.ID_Rekening] = { setor: 0, tarik: 0, count: 0 };
        stats[t.ID_Rekening].count++;
        if (t.Jenis_Transaksi === 'Setor') stats[t.ID_Rekening].setor += Number(t.Jumlah || 0);
        else stats[t.ID_Rekening].tarik += Number(t.Jumlah || 0);
      });
      return ok(reks.map(function (r) {
        var st = stats[r.ID_Rekening] || { setor: 0, tarik: 0, count: 0 };
        return Object.assign({}, r, { Total_Setor: st.setor, Total_Tarik: st.tarik, Saldo: st.setor - st.tarik, Jumlah_Transaksi: st.count });
      }));
    },
    bukaRekeningTabungan: async function (data) {
      var id = genId('TAB');
      await insertRow('rekening_tabungan', Object.assign({ ID_Rekening: id, Tgl_Buka: todayStr(), Status: 'Aktif' }, data));
      if (Number(data.Setoran_Awal || 0) > 0) {
        await API.addTransaksiTabungan({ ID_Rekening: id, Jenis_Transaksi: 'Setor', Jumlah: Number(data.Setoran_Awal), Tanggal: data.Tgl_Buka || todayStr(), Keterangan: 'Setoran Awal' });
      }
      return ok({ id: id }, 'Rekening tabungan berhasil dibuka');
    },
    hapusRekeningTabungan: async function (idRek) {
      await deleteRow('rekening_tabungan', 'ID_Rekening', idRek);
      return ok(null, 'Rekening berhasil dihapus');
    },
    addTransaksiTabungan: async function (data) {
      var u = getSessionUser();
      var rekRes = await sb.from('rekening_tabungan').select('*').eq('ID_Rekening', data.ID_Rekening).maybeSingle();
      var rek = rekRes.data || {};
      var txs = (await selectAll('tabungan')).filter(function (t) { return t.ID_Rekening === data.ID_Rekening && t.Status !== 'Dibatalkan'; });
      var curSaldo = txs.reduce(function (s, t) { return s + (t.Jenis_Transaksi === 'Setor' ? 1 : -1) * Number(t.Jumlah || 0); }, 0);
      var jml = Number(data.Jumlah || 0);
      var newSaldo = data.Jenis_Transaksi === 'Setor' ? (curSaldo + jml) : (curSaldo - jml);
      var id = genId('TXTAB');
      await insertRow('tabungan', {
        ID_Tabungan: id, ID_Rekening: data.ID_Rekening, Nomor_KK: rek.Nomor_KK || data.Nomor_KK || '',
        Nama_Warga: rek.Nama_Warga || data.Nama_Warga || '', Tanggal: data.Tanggal || todayStr(),
        Jenis_Transaksi: data.Jenis_Transaksi, Jumlah: jml, Saldo_Setelahnya: newSaldo,
        Petugas: (u && u.nama) || 'Admin', Keterangan: data.Keterangan || '', Status: 'Aktif'
      });
      return ok({ id: id, saldo: newSaldo }, 'Transaksi tabungan berhasil dicatat');
    },
    getRiwayatTransaksiRekening: async function (idRek) {
      var [rekRes, txs] = await Promise.all([
        sb.from('rekening_tabungan').select('*').eq('ID_Rekening', idRek).maybeSingle(),
        selectAll('tabungan', 'Tanggal', true)
      ]);
      var list = txs.filter(function (t) { return t.ID_Rekening === idRek; });
      var totSetor = 0, totTarik = 0, saldoBerjalan = 0;
      var mapped = list.map(function (t) {
        var jml = Number(t.Jumlah || 0);
        if (t.Status !== 'Dibatalkan') {
          if (t.Jenis_Transaksi === 'Setor') { totSetor += jml; saldoBerjalan += jml; }
          else { totTarik += jml; saldoBerjalan -= jml; }
        }
        return {
          ID_Tabungan: t.ID_Tabungan, Tanggal: t.Tanggal, Jenis: t.Jenis_Transaksi,
          Nominal: jml, Saldo_Berjalan: saldoBerjalan, Petugas: t.Petugas,
          Keterangan: t.Keterangan, Status: t.Status, Alasan_Batal: t.Alasan_Batal
        };
      });
      return ok({
        rekening: rekRes.data || {}, transaksi: mapped,
        total_setor_periode: totSetor, total_tarik_periode: totTarik,
        saldo_akhir: saldoBerjalan, saldo_akhir_periode: saldoBerjalan
      });
    },
    batalkanTransaksiTabungan: async function (idTab, alasan) {
      await updateRow('tabungan', 'ID_Tabungan', idTab, { Status: 'Dibatalkan', Alasan_Batal: alasan || 'Dibatalkan' });
      return ok(null, 'Transaksi tabungan dibatalkan');
    },

    // 11. Pengumuman, Surat, Usulan, Notulen, Ronda, Users, Persetujuan, Log
    getAllPengumuman: async function () { return ok(await selectAll('pengumuman')); },
    addPengumuman: async function (d) { var id = genId('PGM'); await insertRow('pengumuman', Object.assign({ ID_Pengumuman: id, Tgl_Buat: todayStr(), Status: 'Aktif' }, d)); return ok({ id: id }, 'Pengumuman ditambahkan'); },
    deletePengumuman: async function (id) { await deleteRow('pengumuman', 'ID_Pengumuman', id); return ok(null, 'Pengumuman dihapus'); },

    getAllSurat: async function () { return ok(await selectAll('surat')); },
    getAllUsulan: async function () { return ok(await selectAll('usulan_saran')); },
    getAllNotulen: async function () { return ok(await selectAll('notulen_rapat')); },
    getAllJadwalRonda: async function () { return ok(await selectAll('ronda_jadwal')); },
    getAllUsers: async function () {
      var res = await sb.from('users').select('ID_User,Email,Nama,Role,Status,Nomor_KK,Tgl_Daftar,Last_Login,Username,No_HP,NIK,Must_Change_Password,Catatan');
      if (res.error) return fail(res.error.message);
      return ok(res.data || []);
    },
    getPendingUsers: async function () {
      var res = await sb.from('users').select('ID_User,Email,Nama,Role,Status,Nomor_KK,Tgl_Daftar,Username,No_HP,NIK,Catatan').in('Status', ['Pending', 'Menunggu']);
      if (res.error) return fail(res.error.message);
      return ok(res.data || []);
    },
    approveUser: async function (userId, role) {
      await updateRow('users', 'ID_User', userId, { Status: 'Aktif', Role: role || 'Warga' });
      return ok(null, 'Akun pengguna berhasil disetujui');
    },
    rejectUser: async function (userId) {
      await updateRow('users', 'ID_User', userId, { Status: 'Ditolak' });
      return ok(null, 'Permohonan akun ditolak');
    },
    deleteUser: async function (id) { await deleteRow('users', 'ID_User', id); return ok(null, 'Pengguna dihapus'); },
    getWargaListForUserCreation: async function () { return API.getAllKK(); },
    getAllPersetujuan: async function (filterStatus) {
      var rows = await selectAll('persetujuan');
      if (filterStatus && filterStatus !== 'Semua') rows = rows.filter(function (r) { return r.Status === filterStatus; });
      return ok(rows);
    },
    prosesPersetujuan: async function (id, statusApproval, catatan) {
      var u = getSessionUser();
      await updateRow('persetujuan', 'ID_Persetujuan', id, {
        Status: statusApproval, Catatan_Reviewer: catatan || '', Tgl_Review: nowStr(), Reviewer: (u && u.nama) || 'Admin'
      });
      return ok(null, 'Persetujuan berhasil diproses');
    },
    batalPersetujuan: async function (id) {
      await deleteRow('persetujuan', 'ID_Persetujuan', id);
      return ok(null, 'Permohonan persetujuan dibatalkan');
    },
    getLogAktivitas: async function () { return ok(await selectAll('log_aktivitas', 'Timestamp', false)); },
    getLogs: async function (filter) {
      var rows = await selectAll('log_aktivitas', 'Timestamp', false);
      if (filter && filter.limit) rows = rows.slice(0, Number(filter.limit));
      return ok(rows);
    },
    getLogStats: async function () {
      var rows = await selectAll('log_aktivitas');
      var today = todayStr();
      return ok({
        total: rows.length,
        hari_ini: rows.filter(function (r) { return String(r.Timestamp || '').indexOf(today) === 0; }).length
      });
    },
    clearOldLogs: async function () {
      await sb.from('log_aktivitas').delete().neq('ID_Log', '');
      return ok(null, 'Log aktivitas berhasil dibersihkan');
    },
    clearLogAktivitas: async function () { return API.clearOldLogs(); },

    // 12. Database Backup & Restore (.json / .csv)
    getDatabaseOverview: async function () {
      var tables = ['warga', 'anggota', 'pengurus', 'inventaris', 'peminjaman', 'rekening_tabungan', 'tabungan', 'iuran', 'kas', 'pengumuman', 'surat', 'usulan_saran', 'notulen_rapat', 'users', 'log_aktivitas', 'pengaturan'];
      var summary = [];
      for (var i = 0; i < tables.length; i++) {
        var res = await sb.from(tables[i]).select('*', { count: 'exact', head: true });
        summary.push({ name: tables[i], rows: res.count || 0 });
      }
      return ok({ tables: summary });
    },
    getDatabaseBackup: async function (format, sheetName) {
      if (format === 'csv' && sheetName) {
        var tbl = String(sheetName).toLowerCase();
        var rows = await selectAll(tbl);
        var cols = rows.length ? Object.keys(rows[0]) : [];
        var csv = [cols.join(',')].concat(rows.map(function (r) {
          return cols.map(function (c) { return '"' + String(r[c] !== undefined && r[c] !== null ? r[c] : '').replace(/"/g, '""') + '"'; }).join(',');
        })).join('\n');
        return ok({ filename: tbl + '_' + todayStr() + '.csv', content: csv, mimeType: 'text/csv' });
      }
      var tables = ['warga', 'anggota', 'pengurus', 'inventaris', 'pembelian_inventaris', 'peminjaman', 'rekening_tabungan', 'tabungan', 'iuran', 'transaksi_iuran', 'arisan', 'arisan_anggota', 'arisan_setoran', 'kas', 'pengumuman', 'surat', 'usulan_saran', 'notulen_rapat', 'log_aktivitas', 'pengaturan', 'persetujuan', 'ronda_jadwal'];
      var bundle = { meta: { aplikasi: 'E-smaRT10 (Supabase)', tanggalBackup: nowStr() }, sheets: {} };
      for (var i = 0; i < tables.length; i++) {
        var dataRows = await selectAll(tables[i]);
        bundle.sheets[tables[i]] = { rowCount: dataRows.length, rows: dataRows };
      }
      return ok({ filename: 'Backup_RT10_' + todayStr() + '.json', content: JSON.stringify(bundle, null, 2), bundle: bundle });
    },
    exportFullDatabaseBackup: async function () { return API.getDatabaseBackup('json'); },
    restoreDatabase: async function (payload) {
      var sheets = (payload && payload.sheets) || {};
      var keys = Object.keys(sheets);
      for (var i = 0; i < keys.length; i++) {
        var tbl = keys[i].toLowerCase();
        var rows = (sheets[keys[i]] && sheets[keys[i]].rows) || [];
        if (rows.length > 0) {
          await sb.from(tbl).upsert(rows);
        }
      }
      return ok(null, 'Database berhasil direstore (' + keys.length + ' tabel)');
    },
    inisialisasiDatabase: async function () { return ok(null, 'Database Supabase sudah aktif dan siap digunakan.'); }
  };

  function buildPrintableHtml(title, rows) {
    var cols = rows && rows.length ? Object.keys(rows[0]) : ['Info'];
    var ths = cols.map(function (c) { return '<th style="border:1px solid #cbd5e1;padding:6px 8px;background:#f1f5f9;text-align:left;font-size:11px;">' + c + '</th>'; }).join('');
    var trs = (rows || []).map(function (r) {
      return '<tr>' + cols.map(function (c) { return '<td style="border:1px solid #cbd5e1;padding:5px 8px;font-size:11px;">' + (r[c] !== undefined && r[c] !== null ? r[c] : '') + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + title + '</title></head><body style="font-family:Arial,sans-serif;padding:24px;">' +
      '<h2 style="margin:0 0 4px 0;">' + title + '</h2><p style="margin:0 0 16px 0;color:#64748b;font-size:12px;">Dicetak pada: ' + nowStr() + '</p>' +
      '<table style="width:100%;border-collapse:collapse;"><thead><tr>' + ths + '</tr></thead><tbody>' + trs + '</tbody></table>' +
      '<script>window.onload=function(){try{window.focus();}catch(e){}}<\/script></body></html>';
  }
  var pdfTableMap = {
    exportPengurusPDF: ['Susunan Pengurus RT', 'pengurus'],
    exportInventarisPDF: ['Daftar Barang Inventaris RT', 'inventaris'],
    exportKasPDF: ['Laporan Buku Kas RT', 'kas'],
    exportDaftarRekeningPDF: ['Daftar Rekening Tabungan Warga', 'rekening_tabungan'],
    exportRiwayatTransaksiPDF: ['Riwayat Transaksi Tabungan', 'tabungan'],
    exportTagihanIuranPDF: ['Daftar Tagihan Iuran Warga', 'iuran'],
    exportLaporanPotongTabunganPDF: ['Laporan Iuran Potong Tabungan', 'iuran'],
    exportDaftarPesertaArisanPDF: ['Daftar Peserta Arisan Warga', 'arisan_anggota'],
    exportLaporanArisanTabunganPDF: ['Laporan Arisan Potong Tabungan', 'arisan_setoran'],
    exportLaporanArisanTalanganKasPDF: ['Laporan Arisan Talangan Kas', 'arisan_setoran'],
    exportPengumumanPDF: ['Daftar Pengumuman RT', 'pengumuman'],
    exportSuratPDF: ['Arsip Layanan Surat RT', 'surat'],
    exportUsulanPDF: ['Daftar Usulan & Saran Warga', 'usulan_saran'],
    exportNotulenPDF: ['Notulen Rapat RT', 'notulen_rapat'],
    exportJadwalRondaPDF: ['Jadwal Ronda Warga', 'ronda_jadwal'],
    exportLogsPDF: ['Log Aktivitas Sistem', 'log_aktivitas'],
    exportKKPdf: ['Data Kartu Keluarga', 'warga'],
    exportAkunBaruPDF: ['Daftar Akun Pengguna', 'users']
  };
  Object.keys(pdfTableMap).forEach(function (fnName) {
    API[fnName] = async function () {
      var meta = pdfTableMap[fnName];
      var rows = await selectAll(meta[1]);
      var html = buildPrintableHtml(meta[0], rows);
      var w = window.open('', '_blank');
      if (w) { w.document.write(html); w.document.close(); }
      return ok({ html: html, base64: '', filename: meta[1] + '_' + todayStr() + '.pdf' }, 'Pratinjau cetak PDF siap');
    };
  });

  // ── Role Access Matrix APIs (Hak Akses Dinamis) ────────────────
  function isMatrixManager(u) {
    if (!u) return false;
    var r = String(u.role || '').toLowerCase().trim();
    return r === 'super admin' || r === 'superadmin' || r === 'ketua rt' || r === 'ketuart' || r === 'admin';
  }

  API.getRoleAccessMatrix = async function (discoveredKeys) {
    var cfg = {};
    try { cfg = await loadConfigMap(); } catch (e) {}
    var keys = Array.isArray(discoveredKeys) && discoveredKeys.length
      ? discoveredKeys
      : ((typeof window.discoverAppModuleKeys === 'function') ? window.discoverAppModuleKeys() : []);
    var custom = parseRoleMatrixConfig(cfg);
    var effective = buildEffectiveRoleMatrix(cfg, keys);
    var defaults = {};
    ACCESS_ROLES.forEach(function (role) {
      defaults[role] = {};
      var allMods = Object.keys(effective[role] || {});
      allMods.forEach(function (m) {
        defaults[role][m] = getDefaultPermsFor(m, role);
      });
    });
    return ok({
      roles: ACCESS_ROLES.slice(),
      defaultMatrix: defaults,
      customMatrix: custom,
      effectiveMatrix: effective
    });
  };

  API.saveRoleAccessMatrix = async function (matrixObj, discoveredKeys) {
    var u = getSessionUser();
    if (!isMatrixManager(u)) {
      return fail('Akses ditolak. Hanya Super Admin, Ketua RT, atau Admin yang dapat mengubah matriks hak akses.');
    }
    if (!matrixObj || typeof matrixObj !== 'object') {
      return fail('Data matriks hak akses tidak valid.');
    }
    var sanitized = {};
    ACCESS_ROLES.forEach(function (role) {
      var srcRole = matrixObj[role] || {};
      sanitized[role] = {};
      Object.keys(srcRole).forEach(function (modul) {
        var arr = Array.isArray(srcRole[modul]) ? srcRole[modul] : [];
        sanitized[role][modul] = ['view', 'add', 'edit', 'delete'].filter(function (a) {
          return arr.indexOf(a) !== -1;
        });
      });
    });
    // Pengaman agar Super Admin tidak terkunci dari Hak Akses & Pengaturan
    sanitized['Super Admin'] = sanitized['Super Admin'] || {};
    sanitized['Super Admin'].users = ['view', 'add', 'edit', 'delete'];
    sanitized['Super Admin'].pengaturan = ['view', 'add', 'edit', 'delete'];

    var res = await sb.from('pengaturan').upsert([{
      Kunci: 'ROLE_ACCESS_MATRIX',
      Nilai: JSON.stringify(sanitized),
      Tgl_Update: nowStr()
    }], { onConflict: 'Kunci' });
    if (res.error) return fail(res.error.message);

    await logAct('users', 'edit', 'Memperbarui matriks hak akses role secara dinamis');
    var cfg = { ROLE_ACCESS_MATRIX: JSON.stringify(sanitized) };
    var keys = Array.isArray(discoveredKeys) ? discoveredKeys : [];
    return ok({
      effectiveMatrix: buildEffectiveRoleMatrix(cfg, keys),
      currentUserAkses: getFullAksesMap(u.role, cfg, keys)
    }, 'Matriks hak akses berhasil disimpan');
  };

  API.resetRoleAccessMatrix = async function (discoveredKeys) {
    var u = getSessionUser();
    if (!isMatrixManager(u)) {
      return fail('Akses ditolak. Hanya Super Admin, Ketua RT, atau Admin yang dapat mereset matriks hak akses.');
    }
    var res = await sb.from('pengaturan').upsert([{
      Kunci: 'ROLE_ACCESS_MATRIX',
      Nilai: '{}',
      Tgl_Update: nowStr()
    }], { onConflict: 'Kunci' });
    if (res.error) return fail(res.error.message);

    await logAct('users', 'edit', 'Mereset matriks hak akses role ke pengaturan default');
    var keys = Array.isArray(discoveredKeys) ? discoveredKeys : [];
    return ok({
      effectiveMatrix: buildEffectiveRoleMatrix({}, keys),
      currentUserAkses: getFullAksesMap(u.role, {}, keys)
    }, 'Matriks hak akses berhasil dikembalikan ke default');
  };

  // ── Polyfill window.google.script.run ──────────────────────────
  function makeRunner() {
    var _ok = null;
    var _err = null;
    var runner = {
      withSuccessHandler: function (fn) { _ok = fn; return proxy; },
      withFailureHandler: function (fn) { _err = fn; return proxy; }
    };
    var proxy = new Proxy(runner, {
      get: function (target, prop) {
        if (prop in target) return target[prop];
        return function () {
          var args = Array.prototype.slice.call(arguments);
          var handler = API[prop];
          if (!handler) {
            console.warn('[SupabaseBridge] Fungsi belum diimplementasikan:', prop);
            if (_ok) _ok(fail('Fitur "' + prop + '" sedang dalam tahap sinkronisasi Supabase.'));
            return;
          }
          Promise.resolve(handler.apply(null, args))
            .then(function (res) { if (_ok) _ok(res); })
            .catch(function (err) {
              console.error('[SupabaseBridge Error]', prop, err);
              if (_err) _err(err);
              else if (_ok) _ok(fail(err && err.message ? err.message : String(err)));
            });
        };
      }
    });
    return proxy;
  }

  window.google = {
    script: {
      run: new Proxy({}, {
        get: function (_t, prop) {
          return makeRunner()[prop];
        }
      })
    }
  };
})();
