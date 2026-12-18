import { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { Card, Button, Input, SectionTitle, Alert, EmptyState, Spinner } from '@/components/ui';
import { Users, Plus, Trash2, Pencil, Save, X, Copy, Check, ExternalLink } from 'lucide-react';

interface Student {
  id: string;
  nama_murid: string;
  kelas: string;
  nama_madrasah: string;
  wa_ortu: string;
}

interface Row {
  nama_murid: string;
  ttl: string;
  nisn: string;
  kelas: string;
  nama_madrasah: string;
  wa_ortu: string;
}

interface ExtraMuridInfo {
  ttl?: string;
  nisn?: string;
}

interface TeacherRef {
  id: string;
  class_code: string;
}

const EXTRA_STORAGE_KEY = 'kaih_murid_extra_v1';

function readExtraMap(): Record<string, ExtraMuridInfo> {
  try {
    const raw = localStorage.getItem(EXTRA_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeExtraMap(nextMap: Record<string, ExtraMuridInfo>) {
  try {
    localStorage.setItem(EXTRA_STORAGE_KEY, JSON.stringify(nextMap));
  } catch {
    // Abaikan
  }
}

const emptyRow: Row = { nama_murid: '', ttl: '', nisn: '', kelas: '', nama_madrasah: '', wa_ortu: '' };

export default function DataMurid() {
  const [students, setStudents] = useState<Student[]>([]);
  const [extraMap, setExtraMap] = useState<Record<string, ExtraMuridInfo>>(() => readExtraMap());
  const [teachers, setTeachers] = useState<TeacherRef[]>([]);
  const [teacherId, setTeacherId] = useState<string>('');
  const [rows, setRows] = useState<Row[]>([{ ...emptyRow }]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRow, setEditRow] = useState<Row>(emptyRow);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [copied, setCopied] = useState(false);

  const activeTeacher = useMemo(() => teachers.find((t) => t.id === teacherId), [teachers, teacherId]);

  const load = useCallback(async () => {
    setLoading(true);
    const [tRes, sRes] = await Promise.all([
      supabase.from('teachers').select('id, class_code').order('created_at'),
      supabase.from('students').select('id, nama_murid, kelas, nama_madrasah, wa_ortu').order('nama_murid'),
    ]);
    if (tRes.error) setError(tRes.error.message);
    else {
      setTeachers(tRes.data ?? []);
      if (tRes.data?.length && !teacherId) setTeacherId(tRes.data[0].id);
    }
    if (sRes.error) setError(sRes.error.message);
    else setStudents(sRes.data ?? []);
    setExtraMap(readExtraMap());
    setLoading(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function updateRow(i: number, key: keyof Row, value: string) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setOk('');
    if (!teacherId) {
      setError('Tambahkan Data Guru terlebih dahulu di menu Data Guru.');
      return;
    }
    const valid = rows.filter((r) => r.nama_murid.trim());
    if (valid.length === 0) {
      setError('Isi minimal satu nama murid.');
      return;
    }
    const badWa = valid.find((r) => r.wa_ortu && !/^62\d{8,13}$/.test(r.wa_ortu.replace(/[^0-9]/g, '')));
    if (badWa) {
      setError('Nomor WA Orang Tua harus format angka diawali 62, contoh: 6281234567890.');
      return;
    }
    setSaving(true);
    const payload = valid.map((r) => ({
      teacher_id: teacherId,
      nama_murid: r.nama_murid.trim(),
      kelas: r.kelas.trim(),
      nama_madrasah: r.nama_madrasah.trim(),
      wa_ortu: r.wa_ortu.replace(/[^0-9]/g, ''),
    }));
    const { data: inserted, error: err } = await supabase
      .from('students')
      .insert(payload)
      .select('id, nama_murid');
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }

    if (inserted && inserted.length > 0) {
      const nextMap = { ...readExtraMap() };
      inserted.forEach((item, idx) => {
        const ttlVal = valid[idx]?.ttl.trim();
        const nisnVal = valid[idx]?.nisn.replace(/[^0-9]/g, '').trim();
        if (ttlVal || nisnVal) {
          nextMap[item.id] = { ttl: ttlVal || '', nisn: nisnVal || '' };
        }
      });
      writeExtraMap(nextMap);
      setExtraMap(nextMap);
    }

    setRows([{ ...emptyRow }]);
    setOk(`${payload.length} murid berhasil disimpan.`);
    load();
  }
  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!editRow.nama_murid.trim() || !editingId) {
      setError('Nama murid wajib diisi.');
      return;
    }
    const wa = editRow.wa_ortu.replace(/[^0-9]/g, '');
    if (wa && !/^62\d{8,13}$/.test(wa)) {
      setError('Nomor WA Orang Tua harus format angka diawali 62, contoh: 6281234567890.');
      return;
    }
    const { error: err } = await supabase
      .from('students')
      .update({
        nama_murid: editRow.nama_murid.trim(),
        kelas: editRow.kelas.trim(),
        nama_madrasah: editRow.nama_madrasah.trim(),
        wa_ortu: wa,
      })
      .eq('id', editingId);
    if (err) {
      setError(err.message);
      return;
    }

    const nextMap = { ...readExtraMap() };
    const cleanTtl = editRow.ttl.trim();
    const cleanNisn = editRow.nisn.replace(/[^0-9]/g, '').trim();
    if (cleanTtl || cleanNisn) {
      nextMap[editingId] = { ttl: cleanTtl, nisn: cleanNisn };
    } else {
      delete nextMap[editingId];
    }
    writeExtraMap(nextMap);
    setExtraMap(nextMap);

    setEditingId(null);
    load();
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Hapus murid ini beserta foto dan laporannya?')) return;
    const { error } = await supabase.from('students').delete().eq('id', id);
    if (error) setError(error.message);
    const nextMap = { ...readExtraMap() };
    delete nextMap[id];
    writeExtraMap(nextMap);
    setExtraMap(nextMap);
    load();
  }

  async function copyLink() {
    if (!activeTeacher) return;
    const url = `${window.location.origin}/kelas/${activeTeacher.class_code}`;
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
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="space-y-6">
      {teachers.length > 0 && (
        <Card>
          <SectionTitle
            icon={<ExternalLink className="w-5 h-5" />}
            title="Link Khusus Kelas"
            subtitle="Salin dan bagikan ke grup WhatsApp orang tua. Murid cukup memilih namanya, tanpa login."
          />
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={teacherId}
              onChange={(e) => setTeacherId(e.target.value)}
              className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  Kelas ({t.class_code})
                </option>
              ))}
            </select>
            <Button onClick={copyLink} className="sm:w-auto">
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Link tersalin!' : 'Salin Link Khusus Kelas'}
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <SectionTitle
          icon={<Users className="w-5 h-5" />}
          title="Tambah Murid"
          subtitle="Klik + Murid untuk menambah beberapa murid sekaligus, lalu Simpan."
        />
        <form onSubmit={handleSave} className="space-y-4">
          {rows.map((r, i) => (
            <div key={i} className="grid sm:grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_0.9fr_0.7fr_1fr_1fr_auto] gap-3 items-end p-3 rounded-xl bg-emerald-50/50 border border-emerald-100">
              <Input label={`Nama Murid ${i + 1}`} value={r.nama_murid} onChange={(v) => updateRow(i, 'nama_murid', v)} placeholder="Nama lengkap murid" />
              <Input label="TTL (Tempat, Tgl Lahir)" value={r.ttl} onChange={(v) => updateRow(i, 'ttl', v)} placeholder="Tidore, 12 Mei 2016" />
              <Input label="NISN" value={r.nisn} onChange={(v) => updateRow(i, 'nisn', v)} placeholder="0165432198" />
              <Input label="Kelas" value={r.kelas} onChange={(v) => updateRow(i, 'kelas', v)} placeholder="Contoh: III" />
              <Input label="Nama Sekolah" value={r.nama_madrasah} onChange={(v) => updateRow(i, 'nama_madrasah', v)} placeholder="SD Negeri ..." />
              <Input label="No. WA Orang Tua" value={r.wa_ortu} onChange={(v) => updateRow(i, 'wa_ortu', v)} placeholder="6281234567890" hint="Format angka, awali 62" />
              <button
                type="button"
                onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}
                disabled={rows.length === 1}
                className="p-2.5 rounded-xl text-red-500 hover:bg-red-50 disabled:opacity-30 transition justify-self-start lg:justify-self-center"
                title="Hapus baris ini"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {error && <Alert kind="error" message={error} />}
          {ok && <Alert kind="success" message={ok} />}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setRows((p) => [...p, { ...emptyRow }])}>
              <Plus className="w-4 h-4" /> Murid
            </Button>
            <Button type="submit" disabled={saving}>
              <Save className="w-4 h-4" /> {saving ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </div>
        </form>
      </Card>

            {loading ? (
        <Spinner />
      ) : students.length === 0 ? (
        <Card>
          <EmptyState icon={<Users className="w-7 h-7" />} title="Belum ada murid" subtitle="Tambahkan murid melalui formulir di atas." />
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <SectionTitle icon={<Users className="w-5 h-5" />} title={`Daftar Murid (${students.length})`} />
          <table className="w-full text-sm min-w-[780px]">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-200">
                <th className="py-2.5 pr-3 font-semibold">Nama Murid</th>
                <th className="py-2.5 pr-3 font-semibold">TTL</th>
                <th className="py-2.5 pr-3 font-semibold">NISN</th>
                <th className="py-2.5 pr-3 font-semibold">Kelas</th>
                <th className="py-2.5 pr-3 font-semibold">Sekolah</th>
                <th className="py-2.5 pr-3 font-semibold">No. WA Ortu</th>
                <th className="py-2.5 font-semibold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {students.map((s) =>
                editingId === s.id ? (
                  <tr key={s.id} className="border-b border-slate-100">
                    <td colSpan={7} className="py-3">
                      <form onSubmit={handleUpdate} className="grid sm:grid-cols-3 gap-3">
                        <Input label="Nama Murid" value={editRow.nama_murid} onChange={(v) => setEditRow({ ...editRow, nama_murid: v })} />
                        <Input label="TTL (Tempat, Tgl Lahir)" value={editRow.ttl} onChange={(v) => setEditRow({ ...editRow, ttl: v })} />
                        <Input label="NISN" value={editRow.nisn} onChange={(v) => setEditRow({ ...editRow, nisn: v })} />
                        <Input label="Kelas" value={editRow.kelas} onChange={(v) => setEditRow({ ...editRow, kelas: v })} />
                        <Input label="Sekolah" value={editRow.nama_madrasah} onChange={(v) => setEditRow({ ...editRow, nama_madrasah: v })} />
                        <Input label="No. WA Ortu" value={editRow.wa_ortu} onChange={(v) => setEditRow({ ...editRow, wa_ortu: v })} />
                        <div className="sm:col-span-3 flex gap-2">
                          <Button type="submit">
                            <Save className="w-4 h-4" /> Simpan
                          </Button>
                          <Button variant="secondary" onClick={() => setEditingId(null)}>
                            <X className="w-4 h-4" /> Batal
                          </Button>
                        </div>
                      </form>
                    </td>
                  </tr>
                ) : (
                  <tr key={s.id} className="border-b border-slate-100 hover:bg-emerald-50/40 transition">
                    <td className="py-3 pr-3 font-semibold text-slate-800">{s.nama_murid}</td>
                    <td className="py-3 pr-3 text-slate-600">{extraMap[s.id]?.ttl || '-'}</td>
                    <td className="py-3 pr-3 text-slate-600 font-mono text-xs">{extraMap[s.id]?.nisn || '-'}</td>
                    <td className="py-3 pr-3 text-slate-600">{s.kelas || '-'}</td>
                    <td className="py-3 pr-3 text-slate-600">{s.nama_madrasah || '-'}</td>
                    <td className="py-3 pr-3 text-slate-600">{s.wa_ortu || '-'}</td>
                    <td className="py-3">
                      <div className="flex gap-1 justify-end">
                        <button
                          onClick={() => {
                            setEditingId(s.id);
                            setEditRow({
                              nama_murid: s.nama_murid,
                              ttl: extraMap[s.id]?.ttl || '',
                              nisn: extraMap[s.id]?.nisn || '',
                              kelas: s.kelas,
                              nama_madrasah: s.nama_madrasah,
                              wa_ortu: s.wa_ortu,
                            });
                          }}
                          className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50 transition"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(s.id)} className="p-2 rounded-lg text-red-500 hover:bg-red-50 transition" title="Hapus">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
