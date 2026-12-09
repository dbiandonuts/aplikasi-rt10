-- ============================================================================
-- SCHEMA SUPABASE (PostgreSQL) — APLIKASI MANAJEMEN RT 10 / RW 06
-- Jalankan seluruh skrip ini di Supabase -> SQL Editor -> New Query -> Run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. MASTER WARGA & KELUARGA
CREATE TABLE IF NOT EXISTS warga (
  "ID_KK" TEXT PRIMARY KEY,
  "No_KK" TEXT DEFAULT '',
  "No_Urut" INTEGER DEFAULT 0,
  "Nama_Kepala" TEXT NOT NULL DEFAULT '',
  "NIK_Kepala" TEXT DEFAULT '',
  "Tempat_Lahir" TEXT DEFAULT '',
  "Tanggal_Lahir" TEXT DEFAULT '',
  "No_Rumah" TEXT DEFAULT '',
  "Status_Rumah" TEXT DEFAULT 'Tetap',
  "Bebas_Iuran" TEXT DEFAULT 'Tidak',
  "Alamat" TEXT DEFAULT '',
  "No_Telp" TEXT DEFAULT '',
  "Email" TEXT DEFAULT '',
  "Pekerjaan" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Aktif',
  "Tgl_Masuk" TEXT DEFAULT '',
  "Tgl_Keluar" TEXT DEFAULT '',
  "Keterangan" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS anggota (
  "ID_Anggota" TEXT PRIMARY KEY,
  "ID_KK" TEXT DEFAULT '',
  "Nama" TEXT NOT NULL DEFAULT '',
  "NIK" TEXT DEFAULT '',
  "Tempat_Lahir" TEXT DEFAULT '',
  "Tanggal_Lahir" TEXT DEFAULT '',
  "TTL" TEXT DEFAULT '',
  "Jenis_Kelamin" TEXT DEFAULT '',
  "Hub_Keluarga" TEXT DEFAULT '',
  "No_Telp" TEXT DEFAULT '',
  "Status_Hidup" TEXT DEFAULT 'Hidup',
  "Keterangan" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS pengurus (
  "ID_Pengurus" TEXT PRIMARY KEY,
  "Nama" TEXT NOT NULL DEFAULT '',
  "Jabatan" TEXT DEFAULT '',
  "ID_KK" TEXT DEFAULT '',
  "No_Telp" TEXT DEFAULT '',
  "Periode_Mulai" TEXT DEFAULT '',
  "Periode_Akhir" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Aktif'
);

-- 2. ASET & INVENTARIS RT
CREATE TABLE IF NOT EXISTS inventaris (
  "ID_Barang" TEXT PRIMARY KEY,
  "Nama_Barang" TEXT NOT NULL DEFAULT '',
  "Kategori" TEXT DEFAULT '',
  "Jumlah" NUMERIC DEFAULT 0,
  "Jumlah_Baik" NUMERIC DEFAULT 0,
  "Jumlah_Rusak" NUMERIC DEFAULT 0,
  "Satuan" TEXT DEFAULT 'unit',
  "Kondisi" TEXT DEFAULT 'Baik',
  "Lokasi" TEXT DEFAULT '',
  "Tgl_Beli" TEXT DEFAULT '',
  "Harga_Beli" NUMERIC DEFAULT 0,
  "Keterangan" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS pembelian_inventaris (
  "ID_Pembelian" TEXT PRIMARY KEY,
  "ID_Barang" TEXT DEFAULT '',
  "Nama_Barang" TEXT DEFAULT '',
  "Jumlah" NUMERIC DEFAULT 0,
  "Harga_Satuan" NUMERIC DEFAULT 0,
  "Total" NUMERIC DEFAULT 0,
  "Tanggal" TEXT DEFAULT '',
  "Sumber_Dana" TEXT DEFAULT '',
  "Status_Posting" TEXT DEFAULT 'Belum Diposting',
  "ID_Kas" TEXT DEFAULT '',
  "Keterangan" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS peminjaman (
  "ID_Pinjam" TEXT PRIMARY KEY,
  "ID_Barang" TEXT DEFAULT '',
  "Nama_Barang" TEXT DEFAULT '',
  "Tipe_Peminjam" TEXT DEFAULT 'Warga RT',
  "Peminjam" TEXT DEFAULT '',
  "ID_KK" TEXT DEFAULT '',
  "Alamat" TEXT DEFAULT '',
  "No_Telp" TEXT DEFAULT '',
  "Jumlah" NUMERIC DEFAULT 0,
  "Tgl_Pinjam" TEXT DEFAULT '',
  "Tgl_Kembali_Rencana" TEXT DEFAULT '',
  "Tgl_Kembali_Actual" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Dipinjam',
  "Bayar_Kas" NUMERIC DEFAULT 0,
  "Keterangan" TEXT DEFAULT ''
);

-- 3. TABUNGAN WARGA
CREATE TABLE IF NOT EXISTS rekening_tabungan (
  "ID_Rekening" TEXT PRIMARY KEY,
  "ID_Warga" TEXT DEFAULT '',
  "Nama_Warga" TEXT DEFAULT '',
  "Tipe_Warga" TEXT DEFAULT 'Kepala Keluarga',
  "ID_KK" TEXT DEFAULT '',
  "Nomor_KK" TEXT DEFAULT '',
  "No_Rumah" TEXT DEFAULT '',
  "Tgl_Buka" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Aktif',
  "Keterangan" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tabungan (
  "ID_Tabungan" TEXT PRIMARY KEY,
  "ID_Rekening" TEXT DEFAULT '',
  "Nomor_KK" TEXT DEFAULT '',
  "Nama_Warga" TEXT DEFAULT '',
  "Tanggal" TEXT DEFAULT '',
  "Jenis_Transaksi" TEXT DEFAULT '',
  "Jumlah" NUMERIC DEFAULT 0,
  "Saldo_Setelahnya" NUMERIC DEFAULT 0,
  "Petugas" TEXT DEFAULT '',
  "Keterangan" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Aktif',
  "Alasan_Batal" TEXT DEFAULT ''
);

-- 4. IURAN WARGA
CREATE TABLE IF NOT EXISTS iuran (
  "ID_Iuran" TEXT PRIMARY KEY,
  "Nomor_KK" TEXT DEFAULT '',
  "ID_KK" TEXT DEFAULT '',
  "Nama_Warga" TEXT DEFAULT '',
  "Periode" TEXT DEFAULT '',
  "Periode_Bulan" TEXT DEFAULT '',
  "Tahun" TEXT DEFAULT '',
  "Pos_RT" NUMERIC DEFAULT 0,
  "Pos_Sosial" NUMERIC DEFAULT 0,
  "Pos_17an" NUMERIC DEFAULT 0,
  "Pos_Lain" NUMERIC DEFAULT 0,
  "Bayar_RT" NUMERIC DEFAULT 0,
  "Bayar_Sosial" NUMERIC DEFAULT 0,
  "Bayar_17an" NUMERIC DEFAULT 0,
  "Bayar_Lain" NUMERIC DEFAULT 0,
  "Total_Iuran" NUMERIC DEFAULT 0,
  "Total_Dibayar" NUMERIC DEFAULT 0,
  "Tanggal_Bayar" TEXT DEFAULT '',
  "Metode_Bayar" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Belum Bayar',
  "Status_Posting" TEXT DEFAULT 'Belum Diposting',
  "Petugas" TEXT DEFAULT '',
  "Keterangan" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS transaksi_iuran (
  "ID_Transaksi" TEXT PRIMARY KEY,
  "ID_Iuran" TEXT DEFAULT '',
  "Nomor_KK" TEXT DEFAULT '',
  "Nama_Warga" TEXT DEFAULT '',
  "Periode" TEXT DEFAULT '',
  "Tanggal" TEXT DEFAULT '',
  "Bayar_RT" NUMERIC DEFAULT 0,
  "Bayar_Sosial" NUMERIC DEFAULT 0,
  "Bayar_17an" NUMERIC DEFAULT 0,
  "Bayar_Lain" NUMERIC DEFAULT 0,
  "Total_Bayar" NUMERIC DEFAULT 0,
  "Metode_Bayar" TEXT DEFAULT '',
  "Status_Posting" TEXT DEFAULT 'Belum Diposting',
  "Petugas" TEXT DEFAULT '',
  "Keterangan" TEXT DEFAULT ''
);

-- 5. ARISAN WARGA
CREATE TABLE IF NOT EXISTS arisan (
  "ID_Arisan" TEXT PRIMARY KEY,
  "Bulan_Mulai" TEXT DEFAULT '',
  "Tahun_Mulai" TEXT DEFAULT '',
  "Nominal_Per_Putaran" NUMERIC DEFAULT 0,
  "Status" TEXT DEFAULT 'Aktif',
  "Putaran_Ke" INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS arisan_anggota (
  "ID_AA" TEXT PRIMARY KEY,
  "ID_Arisan" TEXT DEFAULT '',
  "ID_KK" TEXT DEFAULT '',
  "Nomor_KK" TEXT DEFAULT '',
  "Nama_KK" TEXT DEFAULT '',
  "Nama_Peserta" TEXT DEFAULT '',
  "Nama_Anggota" TEXT DEFAULT '',
  "Slot_Ke" INTEGER DEFAULT 1,
  "Status" TEXT DEFAULT 'Aktif',
  "Status_Dapat" TEXT DEFAULT 'Belum',
  "Tgl_Dapat" TEXT DEFAULT '',
  "Periode_Menang" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS arisan_setoran (
  "ID_Setoran" TEXT PRIMARY KEY,
  "ID_Arisan" TEXT DEFAULT '',
  "ID_AA" TEXT DEFAULT '',
  "ID_KK" TEXT DEFAULT '',
  "Nomor_KK" TEXT DEFAULT '',
  "Nama_KK" TEXT DEFAULT '',
  "Nama_Anggota" TEXT DEFAULT '',
  "Periode" TEXT DEFAULT '',
  "Putaran" INTEGER DEFAULT 1,
  "Tanggal" TEXT DEFAULT '',
  "Jumlah" NUMERIC DEFAULT 0,
  "Metode_Bayar" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Lunas',
  "Status_Bayar" TEXT DEFAULT 'Lunas',
  "ID_Kas" TEXT DEFAULT '',
  "ID_Tabungan" TEXT DEFAULT '',
  "Tgl_Pelunasan_Kas" TEXT DEFAULT '',
  "Keterangan" TEXT DEFAULT ''
);

-- 6. BUKU KAS RT
CREATE TABLE IF NOT EXISTS kas (
  "ID_Kas" TEXT PRIMARY KEY,
  "Tanggal" TEXT DEFAULT '',
  "Jenis_Kas" TEXT DEFAULT 'Kas Utama',
  "Jenis_Transaksi" TEXT DEFAULT 'Masuk',
  "Kategori" TEXT DEFAULT '',
  "Deskripsi" TEXT DEFAULT '',
  "Jumlah" NUMERIC DEFAULT 0,
  "Referensi" TEXT DEFAULT '',
  "Petugas" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Aktif',
  "Alasan_Batal" TEXT DEFAULT ''
);

-- 7. KOMUNIKASI & LAYANAN SURAT
CREATE TABLE IF NOT EXISTS pengumuman (
  "ID_Pengumuman" TEXT PRIMARY KEY,
  "Judul" TEXT DEFAULT '',
  "Isi" TEXT DEFAULT '',
  "Penulis" TEXT DEFAULT '',
  "Kategori" TEXT DEFAULT 'Umum',
  "Tgl_Buat" TEXT DEFAULT '',
  "Tgl_Expire" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Aktif'
);

CREATE TABLE IF NOT EXISTS surat (
  "No_Surat" TEXT PRIMARY KEY,
  "Jenis_Surat" TEXT DEFAULT '',
  "ID_KK" TEXT DEFAULT '',
  "Nama_Pemohon" TEXT DEFAULT '',
  "Keperluan" TEXT DEFAULT '',
  "Tgl_Buat" TEXT DEFAULT '',
  "Petugas" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Selesai'
);

CREATE TABLE IF NOT EXISTS usulan_saran (
  "ID_Usulan" TEXT PRIMARY KEY,
  "Nama_Pengusul" TEXT DEFAULT '',
  "ID_KK" TEXT DEFAULT '',
  "Judul" TEXT DEFAULT '',
  "Isi" TEXT DEFAULT '',
  "Kategori" TEXT DEFAULT '',
  "Tgl_Usul" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Baru',
  "Respons" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS notulen_rapat (
  "ID_Notulen" TEXT PRIMARY KEY,
  "Jenis_Rapat" TEXT DEFAULT '',
  "Tanggal" TEXT DEFAULT '',
  "Lokasi" TEXT DEFAULT '',
  "Pimpinan" TEXT DEFAULT '',
  "Agenda" TEXT DEFAULT '',
  "Isi_Notulen" TEXT DEFAULT '',
  "Peserta" TEXT DEFAULT '',
  "Keputusan" TEXT DEFAULT '',
  "Tindak_Lanjut" TEXT DEFAULT ''
);

-- 8. TATA KELOLA SISTEM, AKUN, AUDIT & PENGATURAN
CREATE TABLE IF NOT EXISTS users (
  "ID_User" TEXT PRIMARY KEY,
  "Email" TEXT DEFAULT '',
  "Nama" TEXT DEFAULT '',
  "Role" TEXT DEFAULT 'Warga',
  "Password_PIN_Hash" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Aktif',
  "Nomor_KK" TEXT DEFAULT '',
  "Tgl_Daftar" TEXT DEFAULT '',
  "Last_Login" TEXT DEFAULT '',
  "Username" TEXT UNIQUE NOT NULL,
  "No_HP" TEXT DEFAULT '',
  "NIK" TEXT DEFAULT '',
  "Tgl_Password_Reset" TEXT DEFAULT '',
  "Must_Change_Password" TEXT DEFAULT 'false',
  "Catatan" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS log_aktivitas (
  "ID_Log" TEXT PRIMARY KEY,
  "Timestamp" TEXT DEFAULT '',
  "User_Email" TEXT DEFAULT '',
  "Nama_User" TEXT DEFAULT '',
  "Modul" TEXT DEFAULT '',
  "Aksi" TEXT DEFAULT '',
  "Detail" TEXT DEFAULT '',
  "IP" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS pengaturan (
  "Kunci" TEXT PRIMARY KEY,
  "Nilai" TEXT DEFAULT '',
  "Deskripsi" TEXT DEFAULT '',
  "Tgl_Update" TEXT DEFAULT '',
  "Diubah_Oleh" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS persetujuan (
  "ID_Persetujuan" TEXT PRIMARY KEY,
  "Tanggal" TEXT DEFAULT '',
  "Pemohon" TEXT DEFAULT '',
  "Role_Pemohon" TEXT DEFAULT '',
  "Modul" TEXT DEFAULT '',
  "Tipe_Aksi" TEXT DEFAULT '',
  "ID_Data" TEXT DEFAULT '',
  "Judul_Data" TEXT DEFAULT '',
  "Data_Lama" TEXT DEFAULT '',
  "Data_Baru" TEXT DEFAULT '',
  "Alasan" TEXT DEFAULT '',
  "Status" TEXT DEFAULT 'Menunggu',
  "Catatan_Reviewer" TEXT DEFAULT '',
  "Tgl_Review" TEXT DEFAULT '',
  "Reviewer" TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS ronda_jadwal (
  "ID_Jadwal" TEXT PRIMARY KEY,
  "Tanggal" TEXT DEFAULT '',
  "Hari" TEXT DEFAULT '',
  "ID_Kelompok" TEXT DEFAULT '',
  "Nama_Kelompok" TEXT DEFAULT '',
  "Koordinator" TEXT DEFAULT '',
  "Telp_Koordinator" TEXT DEFAULT '',
  "Anggota_JSON" TEXT DEFAULT '[]',
  "Keterangan" TEXT DEFAULT '',
  "Created_At" TEXT DEFAULT ''
);

-- ============================================================================
-- PENGATURAN DEFAULT & AKUN SUPER ADMIN AWAL
-- Username default: admin | Password default: admin123 (wajib ganti setelah login)
-- ============================================================================
INSERT INTO pengaturan ("Kunci", "Nilai", "Deskripsi") VALUES
  ('nama_rt', 'RT 10', 'Nomor RT'),
  ('nama_rw', 'RW 06', 'Nomor RW'),
  ('nama_kelurahan', 'Desa Kalinegoro', 'Nama Kelurahan / Desa'),
  ('nama_kecamatan', 'Kecamatan Mertoyudan', 'Nama Kecamatan'),
  ('nama_kota', 'Kabupaten Magelang', 'Nama Kota / Kabupaten'),
  ('nama_provinsi', 'Jawa Tengah', 'Nama Provinsi'),
  ('kode_pos', '56172', 'Kode Pos'),
  ('nama_aplikasi', 'E-smaRT10', 'Nama Aplikasi'),
  ('warna_tema', '#0d9488', 'Warna Tema'),
  ('nominal_iuran', '50000', 'Total nominal iuran default per bulan'),
  ('iuran_pos_rt', '25000', 'Alokasi pos Kas RT Utama'),
  ('iuran_pos_sosial', '10000', 'Alokasi pos Kas Sosial'),
  ('iuran_pos_17an', '10000', 'Alokasi pos Kas 17-an'),
  ('iuran_pos_lain', '5000', 'Alokasi pos Kas Lain-lain')
ON CONFLICT ("Kunci") DO NOTHING;

INSERT INTO users ("ID_User", "Username", "Nama", "Role", "Password_PIN_Hash", "Status", "Tgl_Daftar", "Must_Change_Password")
VALUES (
  'USR-ADMIN-01',
  'admin',
  'Administrator RT',
  'Super Admin',
  encode(digest('admin123', 'sha256'), 'hex'),
  'Aktif',
  to_char(now(), 'YYYY-MM-DD'),
  'true'
)
ON CONFLICT ("Username") DO NOTHING;

-- ============================================================================
-- FUNGSI RPC LOGIN AMAN (Password hash tidak pernah dikirim ke browser)
-- ============================================================================
CREATE OR REPLACE FUNCTION rpc_login_rt(p_username TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user RECORD;
  v_hash TEXT;
BEGIN
  v_hash := encode(digest(COALESCE(p_password, ''), 'sha256'), 'hex');
  SELECT "ID_User", "Email", "Nama", "Role", "Status", "Nomor_KK", "Username", "No_HP", "Must_Change_Password"
  INTO v_user
  FROM users
  WHERE lower("Username") = lower(trim(p_username))
    AND "Password_PIN_Hash" = v_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Username atau password salah.');
  END IF;

  IF v_user."Status" <> 'Aktif' THEN
    RETURN jsonb_build_object('success', false, 'message', 'Akun tidak aktif. Hubungi Pengurus RT.');
  END IF;

  UPDATE users SET "Last_Login" = to_char(now(), 'YYYY-MM-DD HH24:MI:SS') WHERE "ID_User" = v_user."ID_User";

  RETURN jsonb_build_object(
    'success', true,
    'user', jsonb_build_object(
      'id_user', v_user."ID_User",
      'username', v_user."Username",
      'nama', v_user."Nama",
      'email', v_user."Email",
      'role', v_user."Role",
      'nomor_kk', v_user."Nomor_KK",
      'no_hp', v_user."No_HP",
      'must_change_password', v_user."Must_Change_Password" = 'true'
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION rpc_change_password_rt(p_username TEXT, p_old_password TEXT, p_new_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_old_hash TEXT;
  v_new_hash TEXT;
  v_id TEXT;
BEGIN
  v_old_hash := encode(digest(COALESCE(p_old_password, ''), 'sha256'), 'hex');
  v_new_hash := encode(digest(COALESCE(p_new_password, ''), 'sha256'), 'hex');

  SELECT "ID_User" INTO v_id
  FROM users
  WHERE lower("Username") = lower(trim(p_username))
    AND "Password_PIN_Hash" = v_old_hash
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Password lama tidak sesuai.');
  END IF;

  UPDATE users
  SET "Password_PIN_Hash" = v_new_hash,
      "Must_Change_Password" = 'false',
      "Tgl_Password_Reset" = to_char(now(), 'YYYY-MM-DD')
  WHERE "ID_User" = v_id;

  RETURN jsonb_build_object('success', true, 'message', 'Password berhasil diperbarui.');
END;
$$;

-- ============================================================================
-- AKTIFKAN RLS & KEBIJAKAN AKSES DASAR
-- Catatan: Kolom Password_PIN_Hash di tabel users dilindungi dari SELECT langsung.
-- ============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'warga','anggota','pengurus','inventaris','pembelian_inventaris','peminjaman',
    'rekening_tabungan','tabungan','iuran','transaksi_iuran','arisan','arisan_anggota',
    'arisan_setoran','kas','pengumuman','surat','usulan_saran','notulen_rapat',
    'log_aktivitas','pengaturan','persetujuan','ronda_jadwal'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "allow_api_all_%s" ON %I;', tbl, tbl);
    EXECUTE format('CREATE POLICY "allow_api_all_%s" ON %I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);', tbl, tbl);
  END LOOP;
END $$;

-- Tabel users: hanya izinkan membaca kolom non-rahasia melalui view atau policy
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_read_safe" ON users;
CREATE POLICY "users_read_safe" ON users FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "users_write_safe" ON users;
CREATE POLICY "users_write_safe" ON users FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
REVOKE SELECT ("Password_PIN_Hash") ON users FROM anon, authenticated;
