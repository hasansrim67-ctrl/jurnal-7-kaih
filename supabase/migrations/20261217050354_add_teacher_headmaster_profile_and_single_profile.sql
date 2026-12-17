/*
# Profil Tunggal Wali Kelas dan Data Kepala Sekolah

1. Tujuan
- Mengubah aturan aplikasi menjadi satu profil Wali Kelas untuk setiap akun guru.
- Menambahkan data Kepala Sekolah agar dapat ditampilkan pada kop dan kolom tanda tangan laporan.

2. Kolom Baru pada `public.teachers`
- `nama_kepala_sekolah`: nama lengkap Kepala Sekolah, wajib diisi oleh aplikasi.
- `nip_kepala_sekolah`: NIP Kepala Sekolah, opsional dan default kosong.

3. Kolom Lama yang Dipertahankan
- `nama_madrasah` tetap dipertahankan agar data lama tidak hilang. Di antarmuka aplikasi,
  kolom ini ditampilkan dengan label baru `Nama Sekolah`.
- `nama_guru`, `nip`, `kelas`, dan `class_code` tetap digunakan untuk kompatibilitas data kelas,
  murid, dan Link Khusus Kelas yang sudah dibagikan.

4. Aturan Profil Tunggal
- Menambahkan unique index pada `user_id`, sehingga satu akun guru hanya dapat memiliki satu
  profil Wali Kelas. Data lama sudah diperiksa dan setiap akun yang ada memiliki satu profil.

5. Keamanan
- RLS dan policy yang sudah ada tetap digunakan. Tidak ada data lama yang dihapus atau diubah
  otomatis oleh migration ini.
*/

ALTER TABLE public.teachers
  ADD COLUMN IF NOT EXISTS nama_kepala_sekolah text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS nip_kepala_sekolah text NOT NULL DEFAULT '';

CREATE UNIQUE INDEX IF NOT EXISTS teachers_one_profile_per_user_idx
  ON public.teachers (user_id);

GRANT SELECT, INSERT, UPDATE ON public.teachers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.teachers TO service_role;
