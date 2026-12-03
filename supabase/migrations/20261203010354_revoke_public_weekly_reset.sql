/*
# Cabut Akses Publik ke Fungsi Reset Mingguan

1. Keamanan
- `run_weekly_reset()` hanya boleh dipanggil oleh pg_cron (pemilik fungsi). Sebelumnya
  secara default EXECUTE terbuka untuk PUBLIC/anon/authenticated, sehingga orang luar
  bisa memicu arsip & penghapusan foto sebelum waktunya pada hari Minggu.
- Sekarang: REVOKE dari PUBLIC, anon, authenticated. Tidak ada GRANT baru — pg_cron
  menjalankannya sebagai pemilik fungsi (postgres), jadi tetap berfungsi.
*/

REVOKE EXECUTE ON FUNCTION public.run_weekly_reset() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.run_weekly_reset() FROM anon;
REVOKE EXECUTE ON FUNCTION public.run_weekly_reset() FROM authenticated;
