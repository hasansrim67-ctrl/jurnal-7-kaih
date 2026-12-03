/*
# Jurnal Pemantauan 7 KAIH - Skema Awal

1. Tabel Baru
- `teachers`: profil/kelas milik guru (nama_madrasah, kelas, nama_guru, nip, class_code unik untuk Link Khusus Kelas). Satu guru (user login) bisa punya beberapa kartu kelas.
- `students`: data murid, terhubung ke satu kartu kelas guru (teacher_id).
- `habit_entries`: satu baris per foto kegiatan (student_id, habit_index 1-7, photo_path di Storage, entry_date default tanggal hari ini zona Asia/Jakarta).
- `weekly_reports`: arsip laporan mingguan (skor jsonb, total_score, narasi AI), unik per murid + minggu.

2. Keamanan (RLS)
- RLS aktif di semua tabel.
- Guru (authenticated) hanya bisa melihat/mengubah data miliknya sendiri via auth.uid() = teachers.user_id; murid, foto, dan laporan dicek lewat kepemilikan teacher.
- Anon (portal murid tanpa login) TIDAK punya akses langsung ke tabel; hanya lewat 4 fungsi SECURITY DEFINER: get_class_roster, get_student_week, log_student_entry, remove_student_entry (dengan validasi).
- Storage bucket privat `student-photos` + policy anon/authenticated untuk upload & baca (path diawali id murid berformat uuid); penghapusan hanya via fungsi/edge function.

3. Fungsi
- Batas maksimal 3 foto per kebiasaan per hari divalidasi di log_student_entry.
- entry_date memakai zona Asia/Jakarta sesuai siklus mingguan Indonesia.
*/

CREATE TABLE IF NOT EXISTS public.teachers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  nama_madrasah text NOT NULL,
  kelas text NOT NULL,
  nama_guru text NOT NULL,
  nip text NOT NULL DEFAULT '',
  class_code text NOT NULL UNIQUE DEFAULT upper(substring(gen_random_uuid()::text from 1 for 8)),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  nama_murid text NOT NULL,
  kelas text NOT NULL DEFAULT '',
  nama_madrasah text NOT NULL DEFAULT '',
  wa_ortu text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.habit_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  habit_index smallint NOT NULL CHECK (habit_index BETWEEN 1 AND 7),
  photo_path text NOT NULL,
  entry_date date NOT NULL DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.weekly_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_score integer NOT NULL DEFAULT 0,
  narrative text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, week_start)
);

CREATE INDEX IF NOT EXISTS idx_students_teacher ON public.students(teacher_id);
CREATE INDEX IF NOT EXISTS idx_entries_student_date ON public.habit_entries(student_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_entries_week ON public.habit_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_reports_student_week ON public.weekly_reports(student_id, week_start);

ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.habit_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_reports ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teachers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.students TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weekly_reports TO authenticated;

DROP POLICY IF EXISTS "Guru melihat data miliknya" ON public.teachers;
CREATE POLICY "Guru melihat data miliknya" ON public.teachers
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Guru menambah data miliknya" ON public.teachers;
CREATE POLICY "Guru menambah data miliknya" ON public.teachers
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Guru mengubah data miliknya" ON public.teachers;
CREATE POLICY "Guru mengubah data miliknya" ON public.teachers
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Guru menghapus data miliknya" ON public.teachers;
CREATE POLICY "Guru menghapus data miliknya" ON public.teachers
FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Guru melihat murid miliknya" ON public.students;
CREATE POLICY "Guru melihat murid miliknya" ON public.students
FOR SELECT TO authenticated USING (
  EXISTS (SELECT 1 FROM public.teachers t WHERE t.id = students.teacher_id AND t.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Guru menambah murid miliknya" ON public.students;
CREATE POLICY "Guru menambah murid miliknya" ON public.students
FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.teachers t WHERE t.id = students.teacher_id AND t.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Guru mengubah murid miliknya" ON public.students;
CREATE POLICY "Guru mengubah murid miliknya" ON public.students
FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.teachers t WHERE t.id = students.teacher_id AND t.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM public.teachers t WHERE t.id = students.teacher_id AND t.user_id = auth.uid()));

DROP POLICY IF EXISTS "Guru menghapus murid miliknya" ON public.students;
CREATE POLICY "Guru menghapus murid miliknya" ON public.students
FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.teachers t WHERE t.id = students.teacher_id AND t.user_id = auth.uid())
);

DROP POLICY IF EXISTS "Guru melihat foto miliknya" ON public.habit_entries;
CREATE POLICY "Guru melihat foto miliknya" ON public.habit_entries
FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = habit_entries.student_id AND t.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Guru menambah foto miliknya" ON public.habit_entries;
CREATE POLICY "Guru menambah foto miliknya" ON public.habit_entries
FOR INSERT TO authenticated WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = habit_entries.student_id AND t.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Guru mengubah foto miliknya" ON public.habit_entries;
CREATE POLICY "Guru mengubah foto miliknya" ON public.habit_entries
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = habit_entries.student_id AND t.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = habit_entries.student_id AND t.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Guru menghapus foto miliknya" ON public.habit_entries;
CREATE POLICY "Guru menghapus foto miliknya" ON public.habit_entries
FOR DELETE TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = habit_entries.student_id AND t.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Guru melihat laporan miliknya" ON public.weekly_reports;
CREATE POLICY "Guru melihat laporan miliknya" ON public.weekly_reports
FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = weekly_reports.student_id AND t.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Guru menambah laporan miliknya" ON public.weekly_reports;
CREATE POLICY "Guru menambah laporan miliknya" ON public.weekly_reports
FOR INSERT TO authenticated WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = weekly_reports.student_id AND t.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Guru mengubah laporan miliknya" ON public.weekly_reports;
CREATE POLICY "Guru mengubah laporan miliknya" ON public.weekly_reports
FOR UPDATE TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = weekly_reports.student_id AND t.user_id = auth.uid()
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = weekly_reports.student_id AND t.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "Guru menghapus laporan miliknya" ON public.weekly_reports;
CREATE POLICY "Guru menghapus laporan miliknya" ON public.weekly_reports
FOR DELETE TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = weekly_reports.student_id AND t.user_id = auth.uid()
  )
);

-- RPC: daftar murid untuk portal tanpa login (hanya jika kode kelas cocok)
CREATE OR REPLACE FUNCTION public.get_class_roster(p_class_code text)
RETURNS TABLE (id uuid, nama_murid text, kelas text, nama_madrasah text)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.nama_murid, s.kelas, s.nama_madrasah
  FROM public.students s
  JOIN public.teachers t ON t.id = s.teacher_id
  WHERE t.class_code = upper(trim(p_class_code))
  ORDER BY s.nama_murid;
$$;

-- RPC: riwayat foto satu murid untuk minggu tertentu (privasi antar murid: hanya milik murid itu)
CREATE OR REPLACE FUNCTION public.get_student_week(p_student_id uuid, p_week_start date)
RETURNS TABLE (id uuid, habit_index smallint, photo_path text, entry_date date)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT e.id, e.habit_index, e.photo_path, e.entry_date
  FROM public.habit_entries e
  WHERE e.student_id = p_student_id
    AND e.entry_date >= p_week_start
    AND e.entry_date < p_week_start + INTERVAL '7 days'
  ORDER BY e.created_at;
$$;

-- RPC: catat foto dengan validasi murid ada + maksimal 3 foto per kebiasaan per hari
CREATE OR REPLACE FUNCTION public.log_student_entry(
  p_student_id uuid,
  p_habit_index smallint,
  p_photo_path text,
  p_entry_date date DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.students s JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id = p_student_id
  ) THEN
    RAISE EXCEPTION 'Murid tidak ditemukan';
  END IF;
  IF p_habit_index < 1 OR p_habit_index > 7 THEN
    RAISE EXCEPTION 'Kebiasaan tidak valid';
  END IF;
  IF (SELECT count(*) FROM public.habit_entries
      WHERE student_id = p_student_id AND habit_index = p_habit_index AND entry_date = p_entry_date) >= 3 THEN
    RAISE EXCEPTION 'Maksimal 3 foto per kebiasaan dalam sehari';
  END IF;
  INSERT INTO public.habit_entries (student_id, habit_index, photo_path, entry_date)
  VALUES (p_student_id, p_habit_index, p_photo_path, p_entry_date)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

-- RPC: hapus foto milik murid sendiri (baris + objek storage)
CREATE OR REPLACE FUNCTION public.remove_student_entry(p_entry_id uuid, p_student_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_path text;
BEGIN
  DELETE FROM public.habit_entries
  WHERE id = p_entry_id AND student_id = p_student_id
  RETURNING photo_path INTO v_path;
  IF v_path IS NOT NULL THEN
    DELETE FROM storage.objects WHERE bucket_id = 'student-photos' AND name = v_path;
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.get_class_roster(text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_student_week(uuid, date) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.log_student_entry(uuid, smallint, text, date) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.remove_student_entry(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_class_roster(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_student_week(uuid, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_student_entry(uuid, smallint, text, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_student_entry(uuid, uuid) TO anon, authenticated;

-- Storage bucket privat untuk foto kegiatan
INSERT INTO storage.buckets (id, name, public)
VALUES ('student-photos', 'student-photos', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Upload foto kegiatan" ON storage.objects;
CREATE POLICY "Upload foto kegiatan" ON storage.objects
FOR INSERT TO anon, authenticated WITH CHECK (
  bucket_id = 'student-photos'
  AND (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
);

DROP POLICY IF EXISTS "Baca foto kegiatan" ON storage.objects;
CREATE POLICY "Baca foto kegiatan" ON storage.objects
FOR SELECT TO anon, authenticated USING (bucket_id = 'student-photos');
