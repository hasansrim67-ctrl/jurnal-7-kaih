/*
# Kebijakan Storage Tambahan & Hak Akses Service Role

1. Security
- Guru (authenticated) dapat menghapus objek foto di bucket privat `student-photos`, tetapi hanya folder milik muridnya sendiri (folder pertama = id murid, diverifikasi lewat tabel students/teachers).
- service_role diberi GRANT penuh pada 4 tabel aplikasi agar edge function reset mingguan (mengarsipkan laporan + menghapus foto lama) bisa berjalan. RLS tetap tidak berlaku untuk service_role, tapi GRANT tetap wajib.
*/

DROP POLICY IF EXISTS "Guru hapus foto muridnya" ON storage.objects;
CREATE POLICY "Guru hapus foto muridnya" ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'student-photos'
  AND EXISTS (
    SELECT 1 FROM public.students s
    JOIN public.teachers t ON t.id = s.teacher_id
    WHERE s.id::text = (storage.foldername(name))[1]
      AND t.user_id = auth.uid()
  )
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.teachers TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.students TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.habit_entries TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.weekly_reports TO service_role;
