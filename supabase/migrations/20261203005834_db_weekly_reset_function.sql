/*
# Reset Mingguan Langsung di Database

1. Fungsi Baru
- `public.run_weekly_reset()`: SECURITY DEFINER, dipanggil pg_cron setiap hari pukul 13.00 UTC
  (= 20.00 WIB Minggu). Langkah:
  a) Jika bukan hari Minggu, selesai tanpa melakukan apa pun.
  b) Hitung skor minggu berjalan setiap murid: 1 pencapaian per kebiasaan per hari
     (berapa pun jumlah foto), maksimal 7 per kebiasaan per minggu.
  c) Simpan/perbarui arsip laporan (skor + total + narasi motivasi) di weekly_reports.
  d) Hapus semua baris habit_entries minggu itu dan objek fotonya di storage bucket
     `student-photos`, sehingga Senin form pelaporan murid kembali kosong. Laporan teks tetap ada.

2. Penjadwal
- Mengganti job lama `weekly-reset-7kaih` yang memakai URL placeholder dengan
  pemanggilan langsung fungsi database (tanpa URL / kunci rahasia).

3. Keamanan
- Fungsi berjalan sebagai pemilik (postgres) via pg_cron; tidak dieksekusi publik.
*/

CREATE OR REPLACE FUNCTION public.run_weekly_reset()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, storage AS $$
DECLARE
  v_today date;
  v_dow int;
  v_week_start date;
  v_week_end date;
  v_rec record;
  v_scores jsonb;
  v_total int;
  v_narrative text;
  v_archived int := 0;
  v_photos int := 0;
  v_best text;
  v_best_score int;
  v_weak text;
  v_detail text;
  v_student_id uuid;
  v_paths text[];
  v_habit_names text[] := ARRAY[
    'Bangun Pagi','Beribadah','Berolahraga','Gemar Belajar',
    'Makan Sehat dan Bergizi','Bermasyarakat','Tidur Cepat'
  ];
  v_months text[] := ARRAY['Januari','Februari','Maret','April','Mei','Juni',
    'Juli','Agustus','September','Oktober','November','Desember'];
BEGIN
  v_today := (now() AT TIME ZONE 'Asia/Jakarta')::date;
  v_dow := EXTRACT(ISODOW FROM v_today)::int; -- 7 = Minggu
  IF v_dow <> 7 THEN
    RETURN jsonb_build_object('ran', false, 'reason', 'Bukan hari Minggu');
  END IF;

  v_week_end := v_today + 1;
  v_week_start := v_week_end - 7;

  FOR v_rec IN
    SELECT s.id, s.nama_murid, s.kelas, s.nama_madrasah
    FROM public.students s
  LOOP
    v_student_id := v_rec.id;

    -- Skor per kebiasaan: jumlah hari berbeda dengan minimal satu foto, dibatasi 7
    SELECT jsonb_object_agg(h::text, day_count), COALESCE(SUM(day_count), 0)
    INTO v_scores, v_total
    FROM (
      SELECT h, COALESCE(day_count, 0) AS day_count
      FROM generate_series(1, 7) AS h
      LEFT JOIN (
        SELECT e.habit_index, count(DISTINCT e.entry_date) AS day_count
        FROM public.habit_entries e
        WHERE e.student_id = v_student_id
          AND e.entry_date >= v_week_start
          AND e.entry_date < v_week_end
        GROUP BY e.habit_index
      ) d ON d.habit_index = h
    ) t;

    -- Kebiasaan terbaik
    SELECT v_habit_names[h], COALESCE(day_count, 0)
    INTO v_best, v_best_score
    FROM (
      SELECT h, COALESCE(day_count, 0) AS day_count
      FROM generate_series(1, 7) AS h
      LEFT JOIN (
        SELECT e.habit_index, count(DISTINCT e.entry_date) AS day_count
        FROM public.habit_entries e
        WHERE e.student_id = v_student_id
          AND e.entry_date >= v_week_start
          AND e.entry_date < v_week_end
        GROUP BY e.habit_index
      ) d ON d.habit_index = h
      ORDER BY day_count DESC, h ASC
      LIMIT 1
    ) b;

    -- Rincian skor
    SELECT string_agg(
      v_habit_names[h] || ': ' || COALESCE(day_count, 0)::text || '/7',
      '; ' ORDER BY h
    )
    INTO v_detail
    FROM (
      SELECT h, COALESCE(day_count, 0) AS day_count
      FROM generate_series(1, 7) AS h
      LEFT JOIN (
        SELECT e.habit_index, count(DISTINCT e.entry_date) AS day_count
        FROM public.habit_entries e
        WHERE e.student_id = v_student_id
          AND e.entry_date >= v_week_start
          AND e.entry_date < v_week_end
        GROUP BY e.habit_index
      ) d ON d.habit_index = h
    ) t;

    -- Kebiasaan yang perlu didampingi (skor <= 2), maksimal 3 disebut
    SELECT string_agg(name, ', ')
    INTO v_weak
    FROM (
      SELECT v_habit_names[h] AS name, COALESCE(day_count, 0) AS day_count
      FROM generate_series(1, 7) AS h
      LEFT JOIN (
        SELECT e.habit_index, count(DISTINCT e.entry_date) AS day_count
        FROM public.habit_entries e
        WHERE e.student_id = v_student_id
          AND e.entry_date >= v_week_start
          AND e.entry_date < v_week_end
        GROUP BY e.habit_index
      ) d ON d.habit_index = h
      WHERE COALESCE(day_count, 0) <= 2
      ORDER BY h
      LIMIT 3
    ) w;

    v_narrative :=
      'Assalamu''alaikum. Berikut laporan pemantauan Tujuh Kebiasaan Anak Indonesia Hebat untuk ' ||
      v_rec.nama_murid ||
      ' (Kelas ' || COALESCE(NULLIF(v_rec.kelas, ''), '-') || ', ' || COALESCE(NULLIF(v_rec.nama_madrasah, ''), '-') || ') minggu ' ||
      TO_CHAR(v_week_start, 'DD') || ' ' || v_months[EXTRACT(MONTH FROM v_week_start)::int] || ' – ' ||
      TO_CHAR(v_week_end - 1, 'DD') || ' ' || v_months[EXTRACT(MONTH FROM v_week_end - 1)::int] || ' ' || TO_CHAR(v_week_end - 1, 'YYYY') || '. ' ||
      'Total pencapaian minggu ini: ' || v_total || ' dari 49 poin. ' ||
      CASE
        WHEN v_best_score > 0 THEN
          'Kebiasaan paling menonjol adalah ' || v_best || ' (' || v_best_score || ' dari 7 hari), ' ||
          CASE
            WHEN v_best_score >= 6 THEN 'sangat konsisten dan patut dijadikan teladan'
            WHEN v_best_score >= 4 THEN 'sudah cukup baik dan semakin membaik'
            WHEN v_best_score >= 2 THEN 'sudah mulai tampak, mari terus ditingkatkan'
            ELSE 'baru sesekali terlihat, masih perlu pendampingan'
          END || '. '
        ELSE 'Minggu ini belum ada kebiasaan yang tercatat. Mari mulai minggu depan dengan semangat baru! '
      END ||
      CASE
        WHEN v_weak IS NOT NULL THEN 'Kebiasaan yang perlu didampingi di rumah: ' || v_weak || '. '
        ELSE 'Luar biasa, semua kebiasaan berjalan baik. Pertahankan! '
      END ||
      'Rincian — ' || COALESCE(v_detail, '') || '. ' ||
      'Terima kasih atas dukungan Bapak/Ibu di rumah. Mari terus bimbing anak menjadi Anak Indonesia Hebat yang cerdas, berakhlak, dan sehat. Barakallahu fiikum.';

    INSERT INTO public.weekly_reports (student_id, week_start, scores, total_score, narrative)
    VALUES (v_rec.id, v_week_start, v_scores, v_total, v_narrative)
    ON CONFLICT (student_id, week_start)
    DO UPDATE SET scores = EXCLUDED.scores, total_score = EXCLUDED.total_score, narrative = EXCLUDED.narrative;
    v_archived := v_archived + 1;
  END LOOP;

  -- Kumpulkan path foto sebelum baris dihapus
  SELECT coalesce(array_agg(DISTINCT photo_path), ARRAY[]::text[])
  INTO v_paths
  FROM public.habit_entries
  WHERE entry_date >= v_week_start AND entry_date < v_week_end;

  -- Hapus baris entri mingguan
  DELETE FROM public.habit_entries
  WHERE entry_date >= v_week_start AND entry_date < v_week_end;

  -- Hapus objek storage terkait
  IF array_length(v_paths, 1) > 0 THEN
    WITH removed AS (
      DELETE FROM storage.objects
      WHERE bucket_id = 'student-photos'
        AND name = ANY(v_paths)
      RETURNING name
    )
    SELECT count(*) INTO v_photos FROM removed;
  END IF;

  RETURN jsonb_build_object('ran', true, 'week_start', v_week_start, 'archived', v_archived, 'photos_removed', v_photos);
END $$;

SELECT cron.unschedule('weekly-reset-7kaih');
SELECT cron.schedule(
  'weekly-reset-7kaih',
  '0 13 * * 0',
  $$ SELECT public.run_weekly_reset(); $$
);
