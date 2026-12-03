/*
# Jadwal Reset Mingguan Otomatis (pg_cron + pg_net)

1. Ekstensi
- Mengaktifkan pg_cron (penjadwal tugas di database) dan pg_net (panggilan HTTP asinkron).

2. Cara Kerja
- Setiap hari pukul 13.00 UTC (= 20.00 WIB / waktu setempat Asia/Jakarta), database memanggil
  edge function `weekly-reset`. Function tersebut memeriksa sendiri apakah hari ini Minggu;
  jika bukan, langsung selesai tanpa melakukan apa pun. Jika Minggu, function:
  1) mengarsipkan laporan mingguan (skor + narasi) ke tabel weekly_reports,
  2) menghapus seluruh foto minggu itu dari database dan storage,
  sehingga Senin pagi form pelaporan murid kembali kosong.

3. Keamanan
- Job berjalan sebagai postgres (bukan peran publik); tidak ada hak baru untuk anon/authenticated.
*/

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

SELECT cron.schedule(
  'weekly-reset-7kaih',
  '0 13 * * 0',
  $$
  SELECT net.http_post(
    url := 'https://PLACEHOLDER.supabase.co/functions/v1/weekly-reset',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || current_setting('app.service_role_key', true)
    ),
    body := '{}'::jsonb
  );
  $$
);
