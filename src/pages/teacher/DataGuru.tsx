import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Card, Button, Input, SectionTitle, Alert, EmptyState, Spinner } from '@/components/ui';
import { School, Plus, Pencil, Trash2, Save, X, Copy, Check } from 'lucide-react';

interface TeacherCard {
  id: string;
  nama_madrasah: string;
  kelas: string;
  nama_guru: string;
  nip: string;
  class_code: string;
}

interface FormState {
  nama_madrasah: string;
  kelas: string;
  nama_guru: string;
  nip: string;
}

const emptyForm: FormState = { nama_madrasah: '', kelas: '', nama_guru: '', nip: '' };

export default function DataGuru() {
  const [cards, setCards] = useState<TeacherCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('teachers')
      .select('id, nama_madrasah, kelas, nama_guru, nip, class_code')
      .order('created_at', { ascending: true });
    if (error) setError(error.message);
    else setCards(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!form.nama_madrasah.trim() || !form.kelas.trim() || !form.nama_guru.trim()) {
      setError('Nama Madrasah, Kelas, dan Nama Guru wajib diisi.');
      return;
    }
    setSaving(true);
    const { error: err } = editingId
      ? await supabase.from('teachers').update(form).eq('id', editingId)
      : await supabase.from('teachers').insert(form);
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setForm(emptyForm);
    setEditingId(null);
    load();
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Hapus kartu kelas ini? Semua data murid, foto, dan laporan di dalamnya akan ikut terhapus.')) return;
    const { error } = await supabase.from('teachers').delete().eq('id', id);
    if (error) setError(error.message);
    load();
  }

  function startEdit(c: TeacherCard) {
    setEditingId(c.id);
    setForm({ nama_madrasah: c.nama_madrasah, kelas: c.kelas, nama_guru: c.nama_guru, nip: c.nip });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
  }

  async function copyLink(c: TeacherCard) {
    const url = `${window.location.origin}/kelas/${c.class_code}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(c.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  return (
    <div className="space-y-6">
      <Card>
        <SectionTitle
          icon={<School className="w-5 h-5" />}
          title={editingId ? 'Edit Data Guru & Kelas' : 'Tambah Data Guru & Kelas'}
          subtitle="Setiap kartu kelas memiliki Link Khusus Kelas untuk dibagikan ke orang tua."
        />
        <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-4">
          <Input label="Nama Madrasah" value={form.nama_madrasah} onChange={(v) => setForm({ ...form, nama_madrasah: v })} placeholder="MI/SD ..." />
          <Input label="Kelas" value={form.kelas} onChange={(v) => setForm({ ...form, kelas: v })} placeholder="Contoh: 4A" />
          <Input label="Nama Guru" value={form.nama_guru} onChange={(v) => setForm({ ...form, nama_guru: v })} placeholder="Nama lengkap guru" />
          <Input label="NIP Guru" value={form.nip} onChange={(v) => setForm({ ...form, nip: v })} placeholder="Opsional" />
          {error && <div className="sm:col-span-2"><Alert kind="error" message={error} /></div>}
          <div className="sm:col-span-2 flex gap-2">
            <Button type="submit" disabled={saving}>
              <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
            {editingId && (
              <Button variant="secondary" onClick={cancelEdit}>
                <X className="w-4 h-4" /> Batal
              </Button>
            )}
          </div>
        </form>
      </Card>

      {loading ? (
        <Spinner />
      ) : cards.length === 0 ? (
        <Card>
          <EmptyState icon={<School className="w-7 h-7" />} title="Belum ada data guru" subtitle="Isi formulir di atas untuk membuat kartu kelas pertama Anda." />
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {cards.map((c) => (
            <Card key={c.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">{c.nama_guru}</p>
                  <p className="text-sm text-slate-500 mt-0.5">
                    {c.nama_madrasah} · Kelas {c.kelas}
                  </p>
                  {c.nip && <p className="text-xs text-slate-400 mt-0.5">NIP: {c.nip}</p>}
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button onClick={() => startEdit(c)} className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 transition" title="Edit">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(c.id)} className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition" title="Hapus">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="mt-4 rounded-xl bg-emerald-50 border border-emerald-100 p-3">
                <p className="text-xs font-semibold text-emerald-800 mb-1">Link Khusus Kelas</p>
                <p className="text-xs text-emerald-700 break-all font-mono">
                  {window.location.origin}/kelas/{c.class_code}
                </p>
                <Button variant="success" className="mt-2 w-full !py-2 !text-xs" onClick={() => copyLink(c)}>
                  {copiedId === c.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copiedId === c.id ? 'Tersalin!' : 'Salin Link Khusus Kelas'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
