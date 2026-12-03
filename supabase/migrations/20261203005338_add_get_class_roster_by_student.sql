/*
# Fungsi get_class_roster_by_student

1. Fungsi Baru
- `get_class_roster_by_student(p_student_id uuid)`: mengembalikan nama murid, kelas, dan nama madrasah untuk halaman pelaporan murid (tanpa login). Hanya data murid itu sendiri yang dikembalikan — bukan daftar seluruh kelas.

2. Keamanan
- SECURITY DEFINER dengan search_path aman.
- REVOKE dari PUBLIC/anon lalu GRANT EXECUTE ke anon + authenticated (dipanggil dari portal murid tanpa login).
*/

CREATE OR REPLACE FUNCTION public.get_class_roster_by_student(p_student_id uuid)
RETURNS TABLE (id uuid, nama_murid text, kelas text, nama_madrasah text)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.nama_murid, s.kelas, s.nama_madrasah
  FROM public.students s
  WHERE s.id = p_student_id;
$$;

REVOKE EXECUTE ON FUNCTION public.get_class_roster_by_student(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_class_roster_by_student(uuid) TO anon, authenticated;
