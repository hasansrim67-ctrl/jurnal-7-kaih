/*
# Add full school address to teacher profile

1. Modified Tables
- `public.teachers`: add `alamat_sekolah` (text, not null, default '') — the complete
  address of the school, required in the Data Guru form and printed on the official
  PDF letterhead.
2. Security
- No policy changes: existing owner-scoped RLS policies on `teachers` still apply.
  Existing SELECT/UPDATE grants already cover all table columns for `authenticated`,
  and existing rows keep their data (new column gets the empty-string default).
3. Notes
- Backwards compatible: existing profiles show an empty address until the teacher
  edits their profile.
*/

ALTER TABLE public.teachers
  ADD COLUMN IF NOT EXISTS alamat_sekolah text NOT NULL DEFAULT '';
