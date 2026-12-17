import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Card, Button, Input, Textarea, SectionTitle, Alert, EmptyState, Spinner } from '@/components/ui';
import { School, Pencil, Save, X, Copy, Check, QrCode, UserRound, BadgeCheck } from 'lucide-react';
import { createTeacherQrCodes } from '@/lib/qr';
import type { TeacherFormState, TeacherProfile } from '@/lib/teacherProfile';
import { emptyTeacherForm, teacherFormFromProfile } from '@/lib/teacherProfile';

const PROFILE_COLUMNS = 'id, nama_madrasah, alamat_sekolah, kelas, nama_guru, nip, nama_kepala_sekolah, nip_kepala_sekolah, class_code';

export default function DataGuru() {
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<TeacherFormState>(emptyTeacherForm);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrCodes, setQrCodes] = useState<{ guru: string; kepala: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: loadError } = await supabase
      .from('teachers')
      .select(PROFILE_COLUMNS)
      .maybeSingle();
    if (loadError) {
      setError(loadError.message);
    } else {
      const nextProfile = data as TeacherProfile | null;
      setProfile(nextProfile);
      if (nextProfile) setForm(teacherFormFromProfile(nextProfile));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    if (!profile) {
      setQrCodes(null);
      return () => {
        cancelled = true;
      };
    }
    createTeacherQrCodes(profile).then((codes) => {
      if (!cancelled) setQrCodes(codes);
    }).catch(() => {
      if (!cancelled) setError('QR-Code belum dapat dibuat. Coba muat ulang halaman.');
    });
    return () => {
      cancelled = true;
    };
  }, [profile]);

  function updateField(field: keyof TeacherFormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const required = [form.nama_madrasah, form.alamat_sekolah, form.kelas, form.nama_guru, form.nama_kepala_sekolah];
    if (required.some((value) => !value.trim())) {
      setError('Nama Sekolah, Alamat Sekolah, Kelas, Nama Lengkap Guru, dan Nama Kepala Sekolah wajib diisi.');
      return;
    }

    setSaving(true);
    const payload = {
      nama_madrasah: form.nama_madrasah.trim(),
      alamat_sekolah: form.alamat_sekolah.trim(),
      kelas: form.kelas.trim(),
      nama_guru: form.nama_guru.trim(),
      nip: form.nip.trim(),
      nama_kepala_sekolah: form.nama_kepala_sekolah.trim(),
      nip_kepala_sekolah: form.nip_kepala_sekolah.trim(),
    };
    const result = profile
      ? await supabase.from('teachers').update(payload).eq('id', profile.id)
      : await supabase.from('teachers').insert(payload);
    setSaving(false);

    if (result.error) {
      setError(result.error.message);
      return;
    }
    setEditing(false);
    await load();
  }

  function startEdit() {
    if (!profile) return;
    setForm(teacherFormFromProfile(profile));
    setEditing(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditing(false);
    setForm(profile ? teacherFormFromProfile(profile) : emptyTeacherForm);
    setError('');
  }

  async function copyLink() {
    if (!profile) return;
    const url = `${window.location.origin}/kelas/${profile.class_code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      {(!profile || editing) && (
        <Card>
          <SectionTitle
            icon={<School className="w-5 h-5" />}
            title={profile ? 'Edit Profil Wali Kelas' : 'Buat Profil Wali Kelas'}
            subtitle="Satu akun guru memiliki satu profil Wali Kelas. QR-Code tanda tangan dibuat otomatis setelah disimpan."
          />
          <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-4">
            <Input label="Nama Sekolah" value={form.nama_madrasah} onChange={(value) => updateField('nama_madrasah', value)} placeholder="Nama sekolah" />
            <div className="sm:col-span-2">
              <Textarea
                label="Alamat Sekolah (Lengkap)"
                value={form.alamat_sekolah}
                onChange={(value) => updateField('alamat_sekolah', value)}
                placeholder="Contoh: Jl. Pendidikan No. 1, Tidore Kepulauan, Maluku Utara"
                rows={3}
              />
            </div>
            <Input label="Kelas" value={form.kelas} onChange={(value) => updateField('kelas', value)} placeholder="Contoh: III (TIGA)" />
            <Input label="Nama Lengkap Guru" value={form.nama_guru} onChange={(value) => updateField('nama_guru', value)} placeholder="Nama lengkap Wali Kelas" />
            <Input label="NIP Guru" value={form.nip} onChange={(value) => updateField('nip', value)} placeholder="Opsional" />
            <Input label="Nama Kepala Sekolah" value={form.nama_kepala_sekolah} onChange={(value) => updateField('nama_kepala_sekolah', value)} placeholder="Nama lengkap Kepala Sekolah" />
            <Input label="NIP Kepala Sekolah" value={form.nip_kepala_sekolah} onChange={(value) => updateField('nip_kepala_sekolah', value)} placeholder="Opsional" />
            {error && <div className="sm:col-span-2"><Alert kind="error" message={error} /></div>}
            <div className="sm:col-span-2 flex gap-2">
              <Button type="submit" disabled={saving}>
                <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan Profil Wali Kelas'}
              </Button>
              {profile && (
                <Button variant="secondary" onClick={cancelEdit}>
                  <X className="w-4 h-4" /> Batal
                </Button>
              )}
            </div>
          </form>
        </Card>
      )}

      {profile && !editing ? (
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <BadgeCheck className="w-5 h-5 text-emerald-600" />
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">Profil Wali Kelas</p>
              </div>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">{profile.nama_guru}</h2>
              <p className="text-sm text-slate-500 mt-1">{profile.nama_madrasah} · Kelas {profile.kelas}</p>
            </div>
            <Button variant="secondary" onClick={startEdit}>
              <Pencil className="w-4 h-4" /> Edit Profil
            </Button>
          </div>

          <div className="mt-5 grid sm:grid-cols-2 gap-x-6 gap-y-3 rounded-2xl bg-slate-50 border border-slate-200 p-4 text-sm">
            <div><p className="text-xs text-slate-500">Nama Sekolah</p><p className="font-semibold text-slate-800">{profile.nama_madrasah}</p></div>
            <div><p className="text-xs text-slate-500">Alamat Sekolah</p><p className="font-semibold text-slate-800 whitespace-pre-line">{profile.alamat_sekolah || 'Belum diisi'}</p></div>
            <div><p className="text-xs text-slate-500">Kelas</p><p className="font-semibold text-slate-800">{profile.kelas}</p></div>
            <div><p className="text-xs text-slate-500">NIP Guru</p><p className="font-semibold text-slate-800">{profile.nip || 'Belum diisi'}</p></div>
            <div><p className="text-xs text-slate-500">Kepala Sekolah</p><p className="font-semibold text-slate-800">{profile.nama_kepala_sekolah}</p></div>
            <div><p className="text-xs text-slate-500">NIP Kepala Sekolah</p><p className="font-semibold text-slate-800">{profile.nip_kepala_sekolah || 'Belum diisi'}</p></div>
          </div>

          <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4">
            <div className="flex items-center gap-2 mb-4">
              <QrCode className="w-5 h-5 text-emerald-700" />
              <div><p className="font-bold text-slate-900">QR-Code Tanda Tangan Digital</p><p className="text-xs text-slate-500">Pindai untuk memvalidasi identitas penanda tangan laporan.</p></div>
            </div>
            <div className="grid grid-cols-2 gap-4 max-w-md mx-auto">
              <div className="text-center">
                <div className="mx-auto aspect-square max-w-[150px] rounded-xl bg-white p-2 border border-emerald-100 shadow-sm">
                  {qrCodes?.guru ? <img src={qrCodes.guru} alt="QR-Code validasi Wali Kelas" className="w-full h-full" /> : <div className="h-full flex items-center justify-center text-xs text-slate-400">Membuat QR...</div>}
                </div>
                <p className="mt-2 text-sm font-bold text-slate-800">QR Guru</p>
                <p className="text-xs text-slate-500">{profile.nama_guru}</p>
              </div>
              <div className="text-center">
                <div className="mx-auto aspect-square max-w-[150px] rounded-xl bg-white p-2 border border-emerald-100 shadow-sm">
                  {qrCodes?.kepala ? <img src={qrCodes.kepala} alt="QR-Code validasi Kepala Sekolah" className="w-full h-full" /> : <div className="h-full flex items-center justify-center text-xs text-slate-400">Membuat QR...</div>}
                </div>
                <p className="mt-2 text-sm font-bold text-slate-800">QR Kepala Sekolah</p>
                <p className="text-xs text-slate-500">{profile.nama_kepala_sekolah}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3">
            <p className="text-xs font-semibold text-slate-600 mb-1">Link Khusus Kelas</p>
            <p className="text-xs text-slate-500 break-all font-mono">{window.location.origin}/kelas/{profile.class_code}</p>
            <Button variant="success" className="mt-2 w-full !py-2 !text-xs" onClick={copyLink}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Tersalin!' : 'Salin Link Khusus Kelas'}
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
